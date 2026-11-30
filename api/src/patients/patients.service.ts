import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, QueryFailedError, Repository } from 'typeorm';
import {
  assertAssessmentDate,
  breakDownAge,
  calculateAges,
  calendarDaysBetween,
} from './age-calculation';
import type { ClinicalProfileDto } from './dto/clinical-profile.dto';
import { CreateMotorAssessmentDto } from './dto/create-motor-assessment.dto';
import { CreatePatientDto } from './dto/create-patient.dto';
import { ListPatientsQueryDto } from './dto/list-patients.query.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { MotorAssessment } from './entities/motor-assessment.entity';
import { PatientHistoryEvent } from './entities/patient-history-event.entity';
import { Patient } from './entities/patient.entity';
import { RiskEstimate } from './entities/risk-estimate.entity';
import { RISK_PROVIDER } from './risk.types';
import type { RiskProvider } from './risk.types';
import { AuditService } from '../auth/audit.service';
import type { AuthContext } from '../auth/auth.types';
import { capturePredictors } from './research-data';
import { ConfigService } from '@nestjs/config';

/** Coordina persistencia e historial; verifica propietario o rol admin antes de acceder por ID. */
@Injectable()
export class PatientsService {
  constructor(
    @InjectRepository(Patient) private readonly patients: Repository<Patient>,
    @InjectRepository(MotorAssessment) private readonly assessments: Repository<MotorAssessment>,
    @InjectRepository(RiskEstimate) private readonly riskEstimates: Repository<RiskEstimate>,
    @InjectRepository(PatientHistoryEvent)
    private readonly history: Repository<PatientHistoryEvent>,
    private readonly dataSource: DataSource,
    @Inject(RISK_PROVIDER) private readonly riskProvider: RiskProvider,
    private readonly audit: AuditService,
    private readonly config: ConfigService = new ConfigService(),
  ) {}
  /** Agrega registros persistidos respetando el mismo alcance de acceso que la lista. */
  async overview(auth: AuthContext) {
    const scope = auth.user.role === 'admin' ? null : auth.user.id;
    const [totals, distribution, recentEstimates] = await Promise.all([
      this.dataSource.query(
        `WITH visible AS (SELECT id FROM patients WHERE ($1::uuid IS NULL OR owner_doctor_id = $1))
         SELECT (SELECT count(*)::int FROM visible) AS patients,
           (SELECT count(*)::int FROM motor_assessments a JOIN visible v ON v.id = a.patient_id) AS assessments,
           (SELECT count(*)::int FROM risk_estimates r JOIN visible v ON v.id = r.patient_id) AS estimates`,
        [scope],
      ),
      this.dataSource.query(
        `SELECT COALESCE(r.risk_level, 'unavailable') AS level, count(*)::int AS count
         FROM patients p
         JOIN LATERAL (SELECT risk_level FROM risk_estimates WHERE patient_id = p.id
           ORDER BY calculated_at DESC, id DESC LIMIT 1) r ON true
         WHERE ($1::uuid IS NULL OR p.owner_doctor_id = $1) GROUP BY r.risk_level`,
        [scope],
      ),
      this.dataSource.query(
        `SELECT r.id, r.patient_id AS "patientId", p.anonymous_code AS "anonymousCode",
           r.risk_level AS "riskLevel", r.status, r.provider_version AS "providerVersion",
           r.calculated_at AS "calculatedAt"
         FROM risk_estimates r JOIN patients p ON p.id = r.patient_id
         WHERE ($1::uuid IS NULL OR p.owner_doctor_id = $1)
         ORDER BY r.calculated_at DESC, r.id DESC LIMIT 5`,
        [scope],
      ),
    ]);
    return { ...totals[0], distribution, recentEstimates };
  }

  /** Historial paginado de la BD; nunca incluye pacientes de otro médico. */
  async activity(query: ListPatientsQueryDto, auth: AuthContext) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const scope = auth.user.role === 'admin' ? null : auth.user.id;
    const [counts, items] = await Promise.all([
      this.dataSource.query(
        `SELECT count(*)::int AS total FROM patient_history_events h
         JOIN patients p ON p.id = h.patient_id WHERE ($1::uuid IS NULL OR p.owner_doctor_id = $1)`,
        [scope],
      ),
      this.dataSource.query(
        `SELECT h.id, h.patient_id AS "patientId", p.anonymous_code AS "anonymousCode",
           h.event_type AS "eventType", h.occurred_on AS "occurredOn", h.description,
           h.created_at AS "createdAt"
         FROM patient_history_events h JOIN patients p ON p.id = h.patient_id
         WHERE ($1::uuid IS NULL OR p.owner_doctor_id = $1)
         ORDER BY h.created_at DESC, h.id DESC LIMIT $2 OFFSET $3`,
        [scope, pageSize, (page - 1) * pageSize],
      ),
    ]);
    const total = counts[0].total as number;
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }
  async list(query: ListPatientsQueryDto, auth: AuthContext) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const builder = this.patients
      .createQueryBuilder('patient')
      .orderBy('patient.anonymousCode', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize);
    if (auth.user.role !== 'admin')
      builder.where('patient.owner_doctor_id = :ownerDoctorId', { ownerDoctorId: auth.user.id });
    if (query.search?.trim())
      builder[auth.user.role === 'admin' ? 'where' : 'andWhere'](
        'LOWER(patient.anonymousCode) LIKE LOWER(:search)',
        { search: `%${query.search.trim()}%` },
      );
    const [items, total] = await builder.getManyAndCount();
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }
  async create(dto: CreatePatientDto, auth: AuthContext) {
    this.assertBirthDate(dto.birthDate);
    this.assertClinicalProfile(dto.birthDate, dto.clinicalProfile);
    try {
      return await this.dataSource.transaction(async (manager) => {
        const repository = manager.getRepository(Patient);
        const patient = await repository.save(
          repository.create({
            ...dto,
            id: randomUUID(),
            ownerDoctorId: auth.user.id,
            isSimulated:
              this.config.get('DEMO_MODE') !== 'false' ||
              dto.clinicalProfile?.dataOrigin !== 'clinical',
            clinicalProfile: this.withOxygenUnit(dto.clinicalProfile ?? null),
            apgarFiveMinutes: dto.apgarFiveMinutes ?? null,
            hospitalStayDays: dto.hospitalStayDays ?? null,
            nicu: dto.nicu ?? null,
            mechanicalVentilation: dto.mechanicalVentilation ?? null,
            oxygenTherapy: dto.oxygenTherapy ?? null,
            sepsis: dto.sepsis ?? null,
            intraventricularHemorrhage: dto.intraventricularHemorrhage ?? null,
            periventricularLeukomalacia: dto.periventricularLeukomalacia ?? null,
            anonymizedObservations: dto.anonymizedObservations ?? null,
          }),
        );
        await manager.getRepository(PatientHistoryEvent).save({
          id: randomUUID(),
          patientId: patient.id,
          eventType: 'patient.created',
          occurredOn: patient.birthDate,
          description: 'Registro de paciente creado.',
        });
        await this.audit.record(
          'patient.create',
          'patient',
          auth,
          { resourceId: patient.id },
          manager,
        );
        return patient;
      });
    } catch (error) {
      this.throwPersistenceError(error);
    }
  }
  async update(id: string, dto: UpdatePatientDto, auth: AuthContext) {
    if (dto.birthDate) this.assertBirthDate(dto.birthDate);
    try {
      return await this.dataSource.transaction(async (manager) => {
        const patient = await this.findAccessible(id, auth, manager);
        const birthDate = dto.birthDate ?? patient.birthDate;
        const profile =
          dto.clinicalProfile === undefined
            ? patient.clinicalProfile
            : this.withOxygenUnit(dto.clinicalProfile);
        this.assertClinicalProfile(birthDate, profile);
        const birthChanged = birthDate !== patient.birthDate;
        const dischargeDate = profile?.neonatalDischargeDate;
        const dischargeChanged = dischargeDate !== patient.clinicalProfile?.neonatalDischargeDate;
        if (birthChanged || (dischargeDate && dischargeChanged)) {
          const firstVisit = await manager.getRepository(MotorAssessment).findOne({
            where: { patientId: id },
            order: { assessmentDate: 'ASC' },
          });
          if (
            firstVisit &&
            ((birthChanged && birthDate > firstVisit.assessmentDate) ||
              (dischargeChanged && dischargeDate && dischargeDate >= firstVisit.assessmentDate))
          )
            throw new BadRequestException(
              'Las fechas de nacimiento y alta deben ser coherentes con los seguimientos registrados.',
            );
        }
        Object.assign(patient, dto, { clinicalProfile: profile });
        if (this.config.get('DEMO_MODE') !== 'false' || profile?.dataOrigin !== 'clinical')
          patient.isSimulated = true;
        const saved = await manager.getRepository(Patient).save(patient);
        await this.audit.record('patient.update', 'patient', auth, { resourceId: id }, manager);
        return saved;
      });
    } catch (error) {
      this.throwPersistenceError(error);
    }
  }
  async detail(id: string, auth: AuthContext) {
    const patient = await this.findAccessible(id, auth);
    const assessments = await this.assessments.find({
      where: { patientId: id },
      order: { assessmentDate: 'DESC', createdAt: 'DESC' },
    });
    const riskEstimates = await this.riskEstimates.find({
      where: { patientId: id },
      order: { calculatedAt: 'DESC' },
    });
    const history = await this.history.find({
      where: { patientId: id },
      order: { occurredOn: 'DESC', createdAt: 'DESC' },
    });
    return {
      ...patient,
      assessments: assessments.map((assessment) => this.withAges(assessment)),
      riskEstimates,
      history,
    };
  }

  /** Guarda la versión del proveedor y una copia de sus entradas para explicar el resultado histórico. */
  async estimateRisk(patientId: string, auth: AuthContext) {
    const patient = await this.findAccessible(patientId, auth);
    if (this.config.get('DEMO_MODE') !== 'true' || patient.isSimulated !== true)
      throw new ForbiddenException(
        'SIM-1.0 solo está disponible para pacientes ficticios en modo demostración.',
      );
    const usedVariables = {
      gestationalAgeWeeks: patient.gestationalAgeWeeks ?? null,
      gestationalAgeDays: patient.gestationalAgeDays ?? null,
      birthWeightGrams: patient.birthWeightGrams ?? null,
      apgarFiveMinutes: patient.apgarFiveMinutes ?? null,
      neonatalFlags: [
        { name: 'UCIN', value: patient.nicu ?? null },
        { name: 'Ventilación', value: patient.mechanicalVentilation ?? null },
        { name: 'Oxigenoterapia', value: patient.oxygenTherapy ?? null },
        { name: 'Sepsis', value: patient.sepsis ?? null },
        { name: 'Hemorragia intraventricular', value: patient.intraventricularHemorrhage ?? null },
        {
          name: 'Leucomalacia periventricular',
          value: patient.periventricularLeukomalacia ?? null,
        },
      ],
    };
    const result = this.riskProvider.estimate(usedVariables);
    const estimate = this.riskEstimates.create({
      id: randomUUID(),
      patientId,
      providerVersion: this.riskProvider.version,
      status: result.status,
      riskLevel: result.level,
      factors: result.factors,
      usedVariables: JSON.parse(JSON.stringify(result.usedVariables)),
    });
    const saved = await this.riskEstimates.save(estimate);
    await this.history.save({
      id: randomUUID(),
      patientId,
      eventType: 'risk.estimated',
      occurredOn: new Date().toISOString().slice(0, 10),
      description: `Estimación ${saved.providerVersion}: ${saved.status}.`,
    });
    await this.audit.record('risk.estimate', 'patient', auth, { resourceId: patientId });
    return saved;
  }

  async riskHistory(patientId: string, auth: AuthContext) {
    await this.findAccessible(patientId, auth);
    return this.riskEstimates.find({ where: { patientId }, order: { calculatedAt: 'DESC' } });
  }
  /** Valida la fecha y guarda las edades en días; la respuesta también las desglosa en semanas. */
  async createAssessment(patientId: string, dto: CreateMotorAssessmentDto, auth: AuthContext) {
    if (dto.observedResult && dto.bayleyResult)
      throw new BadRequestException('Registra un solo resultado de instrumento por seguimiento.');
    if (dto.observedResult && !dto.sourceReference)
      throw new BadRequestException(
        'La evaluación con instrumento requiere una referencia de procedencia.',
      );
    if (
      dto.bayleyResult?.results.some(
        (r) =>
          (r.scoreType !== 'category_only' && r.score == null) ||
          (r.scoreType === 'category_only' && r.score != null),
      )
    )
      throw new BadRequestException(
        'La puntuación debe corresponder al tipo declarado; solo categoría no admite una puntuación numérica.',
      );
    try {
      return await this.dataSource.transaction(async (manager) => {
        const patient = await this.findAccessible(patientId, auth, manager);
        try {
          assertAssessmentDate(patient.birthDate, dto.assessmentDate);
          const dischargeDate = patient.clinicalProfile?.neonatalDischargeDate;
          if (dischargeDate && calendarDaysBetween(dischargeDate, dto.assessmentDate) <= 0)
            throw new Error('El seguimiento debe tener una fecha posterior al alta neonatal.');
        } catch (error) {
          throw new BadRequestException((error as Error).message);
        }
        const ages = calculateAges(
          patient.birthDate,
          patient.gestationalAgeWeeks,
          patient.gestationalAgeDays,
          dto.assessmentDate,
        );
        const repository = manager.getRepository(MotorAssessment);
        const assessment = await repository.save(
          repository.create({
            ...dto,
            id: randomUUID(),
            patientId,
            bayleyResult: dto.bayleyResult ?? null,
            observedResult: dto.observedResult ?? null,
            sourceReference: dto.sourceReference ?? null,
            researchPredictors:
              dto.bayleyResult && patient.isSimulated === false ? capturePredictors(patient) : null,
            evaluatorId: auth.user.id,
            validatedAt: null,
            validatedBy: null,
            chronologicalAgeDays: ages.chronological.days,
            correctedAgeDays: ages.corrected.days,
            toneDocumented: dto.toneDocumented ?? null,
            milestonesDocumented: dto.milestonesDocumented ?? null,
            bayleyDocumented: dto.bayleyDocumented ?? null,
            gmfcsDocumented: dto.gmfcsDocumented ?? null,
            notes: dto.notes ?? null,
          }),
        );
        await manager.getRepository(PatientHistoryEvent).save({
          id: randomUUID(),
          patientId,
          eventType: 'motor.assessment',
          occurredOn: assessment.assessmentDate,
          description: 'Seguimiento motor registrado.',
        });
        await this.audit.record(
          'assessment.create',
          'patient',
          auth,
          { resourceId: patientId },
          manager,
        );
        return this.withAges(assessment);
      });
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error as QueryFailedError & { driverError?: { code?: string } }).driverError?.code ===
          '23505'
      )
        throw new ConflictException(
          'Ya existe una evaluación Bayley de esa versión en la misma fecha.',
        );
      throw error;
    }
  }
  private withAges(assessment: MotorAssessment) {
    return {
      ...assessment,
      chronologicalAge: breakDownAge(assessment.chronologicalAgeDays),
      correctedAge: breakDownAge(assessment.correctedAgeDays),
    };
  }
  private withOxygenUnit(profile: ClinicalProfileDto | null): ClinicalProfileDto | null {
    if (!profile) return null;
    return {
      ...profile,
      oxygenDurationUnit: profile.oxygenDurationDays == null ? null : 'days',
    };
  }
  private assertBirthDate(value: string) {
    const today = new Date().toISOString().slice(0, 10);
    try {
      if (calendarDaysBetween(today, value) > 0)
        throw new Error('La fecha de nacimiento no puede ser futura.');
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
  }
  private assertClinicalProfile(
    birthDate: string,
    profile: CreatePatientDto['clinicalProfile'],
  ): void {
    if (!profile) return;
    if (profile.neonatalDischargeDate) {
      try {
        assertAssessmentDate(birthDate, profile.neonatalDischargeDate);
      } catch {
        throw new BadRequestException(
          'La fecha de alta neonatal debe estar entre el nacimiento y hoy.',
        );
      }
    }
    if (
      profile.resuscitationAtBirth === 'no' &&
      profile.resuscitationType &&
      !['none', 'unknown'].includes(profile.resuscitationType)
    )
      throw new BadRequestException(
        'El tipo de reanimación contradice la ausencia de reanimación.',
      );
    if (profile.resuscitationAtBirth === 'yes' && profile.resuscitationType === 'none')
      throw new BadRequestException(
        'La reanimación está presente, pero el tipo indica que no fue requerida.',
      );
  }
  private throwPersistenceError(error: unknown): never {
    if (
      error instanceof QueryFailedError &&
      (error as QueryFailedError & { driverError?: { code?: string } }).driverError?.code ===
        '23505'
    )
      throw new ConflictException('El código anónimo ya existe.');
    throw error;
  }
  // Devuelve el mismo 404 para un ID inexistente o ajeno, sin revelar pacientes de otro doctor.
  private async findAccessible(id: string, auth: AuthContext, manager?: EntityManager) {
    const patients = manager ? manager.getRepository(Patient) : this.patients;
    const patient = await patients.findOne({
      where: auth.user.role === 'admin' ? { id } : { id, ownerDoctorId: auth.user.id },
      ...(manager && { lock: { mode: 'pessimistic_write' } }),
    });
    if (!patient) throw new NotFoundException('Paciente no encontrado.');
    return patient;
  }
}
