import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { Patient } from './entities/patient.entity';
import { MotorAssessment } from './entities/motor-assessment.entity';
import { AuditService } from '../auth/audit.service';
import type { AuthContext } from '../auth/auth.types';
import {
  matchesResearchCandidate,
  RESEARCH_CANDIDATE,
} from '../research-inference/research-candidate';
import { ResearchInferenceService } from '../research-inference/research-inference.service';
import { DemoExportDto, FreezeDischargeDto, ReviewDischargeDto } from './dto/discharge.dto';
import {
  DISCHARGE_SCHEMA,
  dischargeFeatures,
  type DischargeFeatures,
  type ResearchPrediction,
} from './discharge-contract';
import { canonicalJson } from './research-data';

interface Snapshot {
  id: string;
  patient_id: string;
  subject_key: string;
  cohort: string;
  prediction_at: Date | string;
  features_available_at: Date | string;
  is_simulated: boolean;
  features: DischargeFeatures;
  provenance: Record<string, unknown>;
}

interface DischargePredictionRecord {
  id: string;
  snapshotId: string;
  patientId: string;
  actorId: string;
  createdAt: Date;
  features: DischargeFeatures;
  isSimulated: boolean;
  result: ResearchPrediction;
}

const iso = (value: Date | string) => new Date(value).toISOString();

@Injectable()
export class DischargeService {
  constructor(
    private readonly ds: DataSource,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly inference: ResearchInferenceService,
  ) {}

  private admin(auth: AuthContext) {
    if (auth.user.role !== 'admin') throw new ForbiddenException('Requiere administrador.');
  }
  private async patient(id: string, auth: AuthContext, m: EntityManager = this.ds.manager) {
    const patient = await m.getRepository(Patient).findOne({
      where: auth.user.role === 'admin' ? { id } : { id, ownerDoctorId: auth.user.id },
    });
    if (!patient) throw new NotFoundException('Paciente no encontrado.');
    return patient;
  }
  async get(id: string, auth: AuthContext) {
    await this.patient(id, auth);
    const [snapshot] = await this.ds.query(
      'SELECT * FROM discharge_snapshots WHERE patient_id=$1',
      [id],
    );
    return snapshot ?? null;
  }
  async freeze(id: string, dto: FreezeDischargeDto, auth: AuthContext) {
    if (dto.confirmAtDischarge !== true)
      throw new BadRequestException('Confirma los datos al alta.');
    return this.ds.transaction(async (m) => {
      const p = await this.patient(id, auth, m);
      await m.query('SELECT id FROM patients WHERE id=$1 FOR UPDATE', [id]);
      // Read again under the same row lock used by concurrent patient updates.
      const current = await m.getRepository(Patient).findOneByOrFail({ id: p.id });
      const [existing] = await m.query('SELECT id FROM discharge_snapshots WHERE patient_id=$1', [
        id,
      ]);
      if (existing) throw new ConflictException('El snapshot al alta ya existe y es inmutable.');
      const prediction = new Date(dto.predictionAt);
      const available = new Date(dto.featuresAvailableAt);
      if (
        !Number.isFinite(+prediction) ||
        !Number.isFinite(+available) ||
        +available > +prediction ||
        +prediction > Date.now() ||
        dto.predictionAt.slice(0, 10) !== current.clinicalProfile?.neonatalDischargeDate ||
        dto.predictionAt.slice(0, 10) < current.birthDate ||
        dto.featuresAvailableAt.slice(0, 10) < current.birthDate
      )
        throw new BadRequestException(
          'Documenta alta y disponibilidad entre nacimiento y alta, sin fechas futuras.',
        );
      const features = dischargeFeatures(current);
      const simulated =
        current.isSimulated !== false ||
        current.clinicalProfile?.dataOrigin !== 'clinical' ||
        this.config.get('DEMO_MODE') !== 'false';
      const recordedAt = new Date().toISOString();
      const units = {
        gestational_age_weeks: 'weeks',
        birth_weight_g: 'g',
        apgar_5min: 'score_0_10',
        sex: 'category',
        hospitalization_days: 'days',
        oxygen_days: 'days',
      };
      const provenance = {
        source_system: 'neurotemprano',
        source_reference: dto.sourceReference,
        recorded_at: recordedAt,
        original: {
          gestationalAgeWeeks: current.gestationalAgeWeeks ?? null,
          gestationalAgeDays: current.gestationalAgeDays ?? null,
          registeredSex: current.registeredSex ?? null,
        },
        fields: Object.fromEntries(
          Object.entries(units).map(([key, unit]) => [
            key,
            {
              unit,
              source: dto.sourceReference,
              recorded_at: recordedAt,
              refers_to: ['hospitalization_days', 'oxygen_days'].includes(key)
                ? iso(prediction)
                : current.birthDate,
              available_at: iso(available),
            },
          ]),
        ),
        scientific_pending: [
          'duration.O2 source unit',
          'Bayley edition equivalence',
          'outcome horizon',
        ],
      };
      const [saved] = await m.query(
        `INSERT INTO discharge_snapshots
        (id,patient_id,schema_version,subject_key,cohort,prediction_at,features_available_at,is_simulated,features,provenance,actor_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
        [
          randomUUID(),
          id,
          DISCHARGE_SCHEMA,
          randomUUID(),
          dto.cohort,
          iso(prediction),
          iso(available),
          simulated,
          JSON.stringify(features),
          JSON.stringify(provenance),
          auth.user.id,
        ],
      );
      await this.audit.record('discharge.freeze', 'patient', auth, { resourceId: id }, m);
      return saved;
    });
  }
  async predict(id: string, auth: AuthContext) {
    const snapshot: Snapshot | null = await this.get(id, auth);
    if (!snapshot) throw new ConflictException('Registra los datos al alta antes de consultar.');
    const result = await this.inference.predict(snapshot.features);
    const predictionId = randomUUID();
    const createdAt = await this.ds.transaction(async (manager) => {
      const [saved]: { createdAt: Date }[] = await manager.query(
        `INSERT INTO discharge_predictions (id,snapshot_id,result,actor_id) VALUES ($1,$2,$3,$4)
        RETURNING created_at AS "createdAt"`,
        [predictionId, snapshot.id, JSON.stringify(result), auth.user.id],
      );
      await this.audit.record(
        'discharge.predict',
        'patient',
        auth,
        { resourceId: id, metadata: { predictionId } },
        manager,
      );
      return saved.createdAt;
    });
    return {
      id: predictionId,
      snapshotId: snapshot.id,
      patientId: id,
      actorId: auth.user.id,
      createdAt,
      features: snapshot.features,
      isSimulated: snapshot.is_simulated,
      predictionTime: RESEARCH_CANDIDATE.predictionTime,
      protocolId: RESEARCH_CANDIDATE.protocolId,
      ...result,
    };
  }
  async predictions(id: string, auth: AuthContext) {
    await this.patient(id, auth);
    const rows = await this.ds.query<DischargePredictionRecord[]>(
      `SELECT p.id, p.snapshot_id AS "snapshotId", s.patient_id AS "patientId",
        p.actor_id AS "actorId", p.created_at AS "createdAt", s.features,
        s.is_simulated AS "isSimulated", p.result
       FROM discharge_predictions p JOIN discharge_snapshots s ON s.id=p.snapshot_id
       WHERE s.patient_id=$1 ORDER BY p.created_at DESC, p.id DESC`,
      [id],
    );
    return rows.map((row) => ({
      ...row,
      predictionTime: RESEARCH_CANDIDATE.predictionTime,
      protocolId: matchesResearchCandidate(row.result) ? RESEARCH_CANDIDATE.protocolId : null,
    }));
  }
  async review(id: string, dto: ReviewDischargeDto, auth: AuthContext) {
    this.admin(auth);
    if (dto.confirmDocumentedOutcome !== true || dto.confirmScientificEquivalence !== true)
      throw new BadRequestException('La equivalencia científica requiere revisión explícita.');
    const snapshot: Snapshot | null = await this.get(id, auth);
    if (!snapshot || snapshot.is_simulated)
      throw new BadRequestException('No se aprueban registros simulados o sin snapshot.');
    const a = await this.ds.manager
      .getRepository(MotorAssessment)
      .findOneBy({ id: dto.assessmentId, patientId: id });
    if (
      !a?.bayleyResult ||
      !a.bayleyResult.assessorReference ||
      a.bayleyResult.derivedFromModel ||
      !a.validatedAt ||
      !a.validatedBy ||
      !a.evaluatorId ||
      a.correctedAgeDays < 0 ||
      new Date(a.assessmentDate).getTime() <= +new Date(snapshot.prediction_at)
    )
      throw new BadRequestException('Requiere Bayley documentado, verificado y posterior al alta.');
    await this.ds.query(
      `INSERT INTO discharge_reviews
      (id,snapshot_id,assessment_id,protocol_code,institution_code,evidence_reference,actor_id)
      VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        randomUUID(),
        snapshot.id,
        a.id,
        dto.protocolCode,
        dto.institutionCode,
        dto.evidenceReference,
        auth.user.id,
      ],
    );
    await this.audit.record('discharge.review', 'patient', auth, { resourceId: id });
    return { reviewed: true };
  }
  async exportJsonl(dto: DemoExportDto, auth: AuthContext) {
    this.admin(auth);
    const demo = this.config.get('DEMO_MODE') === 'true';
    if (!demo && this.config.get('ML_REAL_EXPORT_ENABLED') !== 'true')
      throw new ForbiddenException(
        'Exportación real deshabilitada hasta revisión institucional y científica.',
      );
    const key = this.config.get<string>('RESEARCH_PSEUDONYM_KEY');
    if (!key || key.length < 32)
      throw new BadRequestException('Configura RESEARCH_PSEUDONYM_KEY (mínimo 32 caracteres).');
    const records = await this.ds.transaction('REPEATABLE READ', async (m) => {
      const snapshots: Snapshot[] = await m.query(
        `SELECT s.* FROM discharge_snapshots s
        JOIN patients p ON p.id=s.patient_id WHERE s.cohort=$1 AND ($2::boolean OR p.is_simulated=false)
        ORDER BY s.subject_key`,
        [dto.cohort, demo],
      );
      const records: Record<string, unknown>[] = [];
      for (const s of snapshots) {
        if (demo ? !s.is_simulated : s.is_simulated) continue;
        const [review] = await m.query(
          `SELECT * FROM discharge_reviews WHERE snapshot_id=$1 AND protocol_code=$2 AND institution_code=$3`,
          [s.id, dto.protocolCode, dto.institutionCode],
        );
        const [authorization] = await m.query(
          `SELECT authorized FROM research_authorizations WHERE patient_id=$1
          AND protocol_code=$2 AND institution_code=$3 ORDER BY created_at DESC,id DESC LIMIT 1`,
          [s.patient_id, dto.protocolCode, dto.institutionCode],
        );
        if (!demo && (!review || authorization?.authorized !== true)) continue;
        const a = review
          ? await m
              .getRepository(MotorAssessment)
              .findOneBy({ id: review.assessment_id, patientId: s.patient_id })
          : null;
        const outcome: Record<string, unknown> | null =
          a?.bayleyResult &&
          a.bayleyResult.assessorReference &&
          !a.bayleyResult.derivedFromModel &&
          a.validatedAt &&
          a.validatedBy &&
          a.evaluatorId &&
          a.correctedAgeDays >= 0 &&
          +new Date(a.assessmentDate) > +new Date(s.prediction_at)
            ? {
                definition_id: 'bayley-motor-observed-v0.1',
                instrument: 'Bayley',
                instrument_edition: a.bayleyResult.instrumentVersion,
                assessment_at: `${a.assessmentDate}T00:00:00.000Z`,
                corrected_age_days_at_assessment: a.correctedAgeDays,
                assessor_ref: createHmac('sha256', key)
                  .update(`assessor:${a.bayleyResult.assessorReference}`)
                  .digest('hex'),
                verified: true,
                harmonization_approved: !demo && !!review,
                derived_from_model: false,
                ...Object.fromEntries(
                  ['gross', 'fine'].map((domain) => {
                    const r = a.bayleyResult!.results.find((r) => r.domain === `${domain}_motor`);
                    return [
                      `${domain}_motor_abnormal`,
                      r?.category === 'altered' ? 1 : r?.category === 'normal' ? 0 : null,
                    ];
                  }),
                ),
              }
            : null;
        if (
          !demo &&
          (!outcome ||
            (outcome.gross_motor_abnormal === null && outcome.fine_motor_abnormal === null))
        )
          continue;
        records.push({
          schema_version: DISCHARGE_SCHEMA,
          source_system: 'neurotemprano',
          source_record_id: createHmac('sha256', key).update(`snapshot:${s.id}`).digest('hex'),
          subject_key: createHmac('sha256', key).update(`subject:${s.subject_key}`).digest('hex'),
          cohort: s.cohort,
          index_event: 'neonatal_discharge',
          prediction_at: iso(s.prediction_at),
          features_available_at: iso(s.features_available_at),
          features: s.features,
          is_simulated: s.is_simulated,
          training_authorized: !demo && authorization?.authorized === true,
          quality_approved: !demo && !!review,
          outcome,
        });
      }
      return records;
    });
    const jsonl = records.map((r) => JSON.stringify(r)).join('\n') + (records.length ? '\n' : '');
    await this.audit.record('discharge.export', 'dataset', auth, {
      metadata: {
        cohort: dto.cohort,
        records: records.length,
        demo,
        protocolCode: dto.protocolCode,
        institutionCode: dto.institutionCode,
        contentHash: createHash('sha256').update(canonicalJson(records)).digest('hex'),
      },
    });
    return jsonl;
  }
}
