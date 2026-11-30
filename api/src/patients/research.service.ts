import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { DataSource, In, EntityManager } from 'typeorm';
import { Patient } from './entities/patient.entity';
import { MotorAssessment } from './entities/motor-assessment.entity';
import { AuditService } from '../auth/audit.service';
import type { AuthContext } from '../auth/auth.types';
import { ResearchAuthorizationDto, ResearchProtocolDto } from './dto/research.dto';
import {
  assessmentExclusions,
  canonicalJson,
  trainingFeatures,
  RESEARCH_SCHEMA_VERSION,
} from './research-data';
import { calendarDaysBetween } from './age-calculation';

/** Selecciona evidencia clínica autorizada. Ninguna consulta usa risk_estimates como etiqueta. */
@Injectable()
export class ResearchService {
  constructor(
    private readonly ds: DataSource,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}
  private admin(auth: AuthContext): void {
    if (auth.user.role !== 'admin')
      throw new ForbiddenException(
        'La creación y exportación de datasets requiere un administrador.',
      );
  }
  private async accessible(id: string, auth: AuthContext, manager = this.ds.manager) {
    const patient = await manager.getRepository(Patient).findOne({
      where: auth.user.role === 'admin' ? { id } : { id, ownerDoctorId: auth.user.id },
    });
    if (!patient) throw new NotFoundException('Paciente no encontrado.');
    return patient;
  }
  async authorizations(id: string, auth: AuthContext) {
    await this.accessible(id, auth);
    return this.ds.query(
      `SELECT DISTINCT ON (protocol_code, institution_code) id, protocol_code AS "protocolCode",
      institution_code AS "institutionCode", authorized, basis, evidence_reference AS "evidenceReference", created_at AS "createdAt"
      FROM research_authorizations WHERE patient_id = $1 ORDER BY protocol_code, institution_code, created_at DESC, id DESC`,
      [id],
    );
  }
  async authorize(id: string, dto: ResearchAuthorizationDto, auth: AuthContext) {
    this.admin(auth);
    const eventId = randomUUID();
    await this.ds.transaction(async (manager) => {
      await this.accessible(id, auth, manager);
      await manager.query('SELECT id FROM patients WHERE id = $1 FOR UPDATE', [id]);
      await manager.query(
        `INSERT INTO research_authorizations (id, patient_id, protocol_code, institution_code, authorized, basis, evidence_reference, actor_id, created_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,clock_timestamp())`,
        [
          eventId,
          id,
          dto.protocolCode,
          dto.institutionCode,
          dto.authorized,
          dto.basis,
          dto.evidenceReference,
          auth.user.id,
        ],
      );
    });
    await this.audit.record(
      dto.authorized ? 'research.authorize' : 'research.revoke',
      'patient',
      auth,
      { resourceId: id },
    );
    return this.authorizations(id, auth);
  }
  async validate(id: string, assessmentId: string, auth: AuthContext) {
    await this.ds.transaction(async (manager) => {
      const patient = await this.accessible(id, auth, manager);
      if (patient.isSimulated !== false)
        throw new BadRequestException(
          'Los seguimientos ficticios no se validan para investigación.',
        );
      const repository = manager.getRepository(MotorAssessment);
      const assessment = await repository.findOne({
        where: { id: assessmentId, patientId: id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!assessment) throw new NotFoundException('Evaluación no encontrada.');
      if (!assessment.bayleyResult || assessment.bayleyResult.derivedFromModel)
        throw new BadRequestException('Registra primero un resultado Bayley estructurado.');
      const snapshot = assessment.researchPredictors;
      if (
        snapshot?.['dataOrigin'] !== 'clinical' ||
        !snapshot['sourceReference'] ||
        !snapshot['predictionDate'] ||
        !snapshot['definitionsVersion']
      )
        throw new BadRequestException(
          'El snapshot debe documentar origen clínico, referencia, alta neonatal y versión de definiciones. Registra una nueva evaluación con datos completos.',
        );
      if (
        assessment.bayleyResult.results.some(
          (r) => r.scoreType !== 'category_only' && r.score == null,
        )
      )
        throw new BadRequestException('Falta la puntuación documentada.');
      try {
        if (
          calendarDaysBetween(String(snapshot['birthDate']), String(snapshot['predictionDate'])) <
            0 ||
          calendarDaysBetween(String(snapshot['predictionDate']), assessment.assessmentDate) <= 0
        )
          throw new Error();
      } catch {
        throw new BadRequestException(
          'La evaluación debe ser posterior al alta neonatal documentada.',
        );
      }
      if (!assessment.validatedAt) {
        assessment.validatedAt = new Date();
        assessment.validatedBy = auth.user.id;
        await repository.save(assessment);
      }
    });
    await this.audit.record('research.validate', 'assessment', auth, { resourceId: assessmentId });
    return { validated: true };
  }
  private async select(protocol: ResearchProtocolDto, auth: AuthContext, manager: EntityManager) {
    if (protocol.minCorrectedAgeDays > protocol.maxCorrectedAgeDays)
      throw new BadRequestException('La ventana de edad es inválida.');
    const patients = await manager.getRepository(Patient).find({
      where: auth.user.role === 'admin' ? {} : { ownerDoctorId: auth.user.id },
      order: { id: 'ASC' },
    });
    const assessments = patients.length
      ? await manager.getRepository(MotorAssessment).find({
          where: { patientId: In(patients.map((p) => p.id)) },
          order: { assessmentDate: 'ASC', createdAt: 'ASC', id: 'ASC' },
        })
      : [];
    const authorizations: { patient_id: string; authorized: boolean }[] = await manager.query(
      `SELECT DISTINCT ON (patient_id) patient_id, authorized FROM research_authorizations
      WHERE protocol_code = $1 AND institution_code = $2 ORDER BY patient_id, created_at DESC, id DESC`,
      [protocol.protocolCode, protocol.institutionCode],
    );
    const allowed = new Set(authorizations.filter((a) => a.authorized).map((a) => a.patient_id));
    const selected: { patientId: string; assessment: MotorAssessment }[] = [];
    const seenReferences = new Set<string>();
    const exclusions: Record<string, number> = {};
    for (const patient of patients) {
      let reasons: string[] = [];
      if (patient.isSimulated !== false) reasons = ['simulated_subject'];
      else if (!allowed.has(patient.id)) reasons = ['missing_research_authorization'];
      else {
        const visits = assessments.filter((a) => a.patientId === patient.id);
        const eligible = visits.find((a) => assessmentExclusions(a, protocol).length === 0);
        if (eligible) {
          const reference = String(eligible.researchPredictors!['sourceReference']);
          if (seenReferences.has(reference)) reasons = ['duplicate_source_reference'];
          else {
            seenReferences.add(reference);
            selected.push({ patientId: patient.id, assessment: eligible });
            continue;
          }
        } else {
          reasons = visits.length
            ? [...new Set(visits.flatMap((a) => assessmentExclusions(a, protocol)))]
            : ['missing_assessment'];
        }
      }
      for (const reason of reasons) exclusions[reason] = (exclusions[reason] ?? 0) + 1;
    }
    const altered = selected.filter(
      (s) =>
        s.assessment.bayleyResult!.results.find((r) => r.domain === protocol.domain)!.category ===
        'altered',
    ).length;
    return {
      selected,
      quality: {
        totalPatients: patients.length,
        eligiblePatients: selected.length,
        excludedPatients: patients.length - selected.length,
        exclusions,
        labels: { altered, normal: selected.length - altered },
      },
    };
  }
  async preview(protocol: ResearchProtocolDto, auth: AuthContext) {
    const selection = await this.select(protocol, auth, this.ds.manager);
    await this.audit.record('research.preview', 'dataset', auth);
    return selection.quality;
  }
  async createDataset(protocol: ResearchProtocolDto, auth: AuthContext) {
    this.admin(auth);
    const key = this.config.get<string>('RESEARCH_PSEUDONYM_KEY');
    if (!key || key.length < 32)
      throw new ServiceUnavailableException(
        'Configura RESEARCH_PSEUDONYM_KEY de al menos 32 caracteres.',
      );
    const result = await this.ds.transaction('REPEATABLE READ', async (manager) => {
      const { selected, quality } = await this.select(protocol, auth, manager);
      if (!selected.length)
        throw new BadRequestException({ message: 'No hay registros elegibles.', quality });
      const samples = selected.map(({ patientId, assessment }) => {
        const outcome = assessment.bayleyResult!.results.find((r) => r.domain === protocol.domain)!;
        return {
          subjectId: createHmac('sha256', key)
            .update(`${protocol.institutionCode}:${patientId}`)
            .digest('hex'),
          source: 'clinical_app',
          X: trainingFeatures(assessment.researchPredictors!),
          y: outcome.category === 'altered' ? 1 : 0,
          outcome: {
            domain: protocol.domain,
            instrument: 'Bayley',
            version: protocol.instrumentVersion,
            interpretationRule: protocol.interpretationRule,
            chronologicalAgeDays: assessment.chronologicalAgeDays,
            correctedAgeDays: assessment.correctedAgeDays,
          },
        };
      });
      const id = randomUUID();
      const contentHash = createHash('sha256')
        .update(canonicalJson({ schemaVersion: RESEARCH_SCHEMA_VERSION, protocol, samples }))
        .digest('hex');
      await manager.query(
        `INSERT INTO research_datasets (id,schema_version,protocol,content_hash,samples,quality,member_patient_ids,actor_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          id,
          RESEARCH_SCHEMA_VERSION,
          JSON.stringify(protocol),
          contentHash,
          JSON.stringify(samples),
          JSON.stringify(quality),
          JSON.stringify(selected.map((s) => s.patientId)),
          auth.user.id,
        ],
      );
      return { id, schemaVersion: RESEARCH_SCHEMA_VERSION, contentHash, quality };
    });
    await this.audit.record('research.snapshot', 'dataset', auth, { resourceId: result.id });
    return result;
  }
  async exportDataset(id: string, auth: AuthContext) {
    this.admin(auth);
    const [dataset] = await this.ds.query('SELECT * FROM research_datasets WHERE id = $1', [id]);
    if (!dataset) throw new NotFoundException('Dataset no encontrado.');
    const current: { patient_id: string; authorized: boolean }[] = await this.ds.query(
      `SELECT DISTINCT ON (a.patient_id) a.patient_id, a.authorized
      FROM research_authorizations a JOIN patients p ON p.id=a.patient_id
      WHERE a.protocol_code=$1 AND a.institution_code=$2 AND p.is_simulated=false
      ORDER BY a.patient_id, a.created_at DESC, a.id DESC`,
      [dataset.protocol.protocolCode, dataset.protocol.institutionCode],
    );
    const allowed = new Set(current.filter((a) => a.authorized).map((a) => a.patient_id));
    if (dataset.member_patient_ids.some((patientId: string) => !allowed.has(patientId))) {
      await this.audit.record('research.export', 'dataset', auth, {
        resourceId: id,
        outcome: 'denied',
        metadata: { reason: 'authorization_or_origin_changed' },
      });
      throw new ConflictException(
        'Cambió la elegibilidad de un integrante. Genera una nueva versión elegible.',
      );
    }
    await this.audit.record('research.export', 'dataset', auth, { resourceId: id });
    return {
      id,
      schemaVersion: dataset.schema_version,
      protocol: dataset.protocol,
      contentHash: dataset.content_hash,
      createdAt: dataset.created_at,
      quality: dataset.quality,
      samples: dataset.samples,
    };
  }
  listDatasets(auth: AuthContext) {
    this.admin(auth);
    return this.ds.query(
      `SELECT id, schema_version AS "schemaVersion", protocol, content_hash AS "contentHash", quality, created_at AS "createdAt" FROM research_datasets ORDER BY created_at DESC, id DESC LIMIT 50`,
    );
  }
}
