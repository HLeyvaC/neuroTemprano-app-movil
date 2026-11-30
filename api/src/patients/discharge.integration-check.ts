/** Synthetic PostgreSQL check in a new transaction-local schema. Always rolls back.
 * Run from api: pnpm exec ts-node --transpile-only src/patients/discharge.integration-check.ts
 */
import 'dotenv/config';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { ResearchInferenceService } from '../research-inference/research-inference.service';
import { CreatePatientsAndHistory1760000000000 } from '../database/migrations/1760000000000-CreatePatientsAndHistory';
import { CreateMotorAssessments1760000001000 } from '../database/migrations/1760000001000-CreateMotorAssessments';
import { CreateRiskEstimates1760000002000 } from '../database/migrations/1760000002000-CreateRiskEstimates';
import { CreateAuthentication1760000003000 } from '../database/migrations/1760000003000-CreateAuthentication';
import { ResearchCapture1760000004000 } from '../database/migrations/1760000004000-ResearchCapture';
import { DischargeSnapshots1760000005000 } from '../database/migrations/1760000005000-DischargeSnapshots';
import { ObservedMotorFollowup1760000006000 } from '../database/migrations/1760000006000-ObservedMotorFollowup';
import { Patient } from './entities/patient.entity';
import { MotorAssessment } from './entities/motor-assessment.entity';
import { DischargeService } from './discharge.service';

async function check() {
  const schema = `nt_check_${randomUUID().replaceAll('-', '')}`;
  const ds = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    schema,
    entities: [Patient, MotorAssessment],
    synchronize: false,
    dropSchema: false,
    extra: { connectionTimeoutMillis: 3000 },
  });
  await ds.initialize();
  const runner = ds.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  try {
    await runner.query(`CREATE SCHEMA "${schema}"`);
    await runner.query(`SET LOCAL search_path TO "${schema}"`);
    for (const migration of [
      new CreatePatientsAndHistory1760000000000(),
      new CreateMotorAssessments1760000001000(),
      new CreateRiskEstimates1760000002000(),
      new CreateAuthentication1760000003000(),
      new ResearchCapture1760000004000(),
      new DischargeSnapshots1760000005000(),
      new ObservedMotorFollowup1760000006000(),
    ])
      await migration.up(runner);
    const actor = randomUUID();
    await runner.query(
      `INSERT INTO doctors(id,email,display_name,password_hash,role) VALUES ($1,'check@example.invalid','Synthetic','unused','admin')`,
      [actor],
    );
    const id = randomUUID();
    await runner.manager.getRepository(Patient).save({
      id,
      anonymousCode: 'SYNTHETIC',
      birthDate: '2025-01-01',
      registeredSex: 'unknown',
      gestationalAgeWeeks: 30,
      gestationalAgeDays: 4,
      birthWeightGrams: 1400,
      birthRoute: 'unknown',
      apgarOneMinute: 7,
      apgarFiveMinutes: null,
      hospitalStayDays: 40,
      ownerDoctorId: actor,
      isSimulated: true,
      clinicalProfile: {
        dataOrigin: 'demo',
        neonatalDischargeDate: '2025-02-10',
        oxygenDurationDays: 41,
      },
    });
    const facade = {
      manager: runner.manager,
      query: runner.query.bind(runner),
      transaction: async (first: unknown, work?: (m: unknown) => unknown) =>
        typeof first === 'function' ? first(runner.manager) : work!(runner.manager),
    };
    const events: unknown[] = [];
    const config = new ConfigService({
      DEMO_MODE: 'true',
      RESEARCH_PSEUDONYM_KEY: 'synthetic-only-key-'.repeat(3),
    });
    const service = new DischargeService(
      facade as never,
      config,
      {
        record: async (...args: unknown[]) => {
          events.push(args);
        },
      } as never,
      new ResearchInferenceService(config),
    );
    const auth = {
      user: {
        id: actor,
        role: 'admin' as const,
        email: 'check@example.invalid',
        displayName: 'Synthetic',
      },
      sessionId: '',
      csrfHash: '',
    };
    const dto = {
      predictionAt: '2025-02-10T12:00:00-07:00',
      featuresAvailableAt: '2025-02-10T12:00:00-07:00',
      cohort: 'synthetic-check',
      sourceReference: 'synthetic-source',
      confirmAtDischarge: true as const,
    };
    await service.freeze(id, dto, auth);
    const original = await service.get(id, auth);
    assert.equal(original.features.gestational_age_weeks, 30 + 4 / 7);
    assert.equal(original.features.apgar_5min, null);
    assert.equal(original.features.oxygen_days, 41);
    await runner.manager.getRepository(Patient).update({ id }, { birthWeightGrams: 1700 });
    assert.deepEqual((await service.get(id, auth)).features, original.features);
    await assert.rejects(service.freeze(id, dto, auth), /inmutable/);
    for (const sql of [
      `UPDATE discharge_snapshots SET features='{}'::jsonb WHERE patient_id=$1`,
      `DELETE FROM discharge_snapshots WHERE patient_id=$1`,
      `UPDATE patients SET is_simulated=false WHERE id=$1`,
    ]) {
      await runner.query('SAVEPOINT immutable_check');
      await assert.rejects(runner.query(sql, [id]));
      await runner.query('ROLLBACK TO SAVEPOINT immutable_check');
    }
    const jsonl = await service.exportJsonl(
      { cohort: dto.cohort, protocolCode: 'check-protocol', institutionCode: 'check-institution' },
      auth,
    );
    const record = JSON.parse(jsonl);
    assert.equal(record.is_simulated, true);
    assert.equal(record.training_authorized, false);
    assert.equal(record.quality_approved, false);
    assert.equal(record.features.birth_weight_g, 1400);
    assert.equal(events.length, 2);
    if (process.env.NT_CHECK_JSONL_PATH)
      writeFileSync(process.env.NT_CHECK_JSONL_PATH, jsonl, 'utf8');
    // Synthetic clinical branch: explicit review is exercised only on disposable fixtures.
    const clinicalId = randomUUID();
    const clinical = {
      ...(await runner.manager.getRepository(Patient).findOneByOrFail({ id })),
      id: clinicalId,
      anonymousCode: 'SYNTHETIC-CLINICAL',
      isSimulated: false,
      clinicalProfile: { dataOrigin: 'clinical' as const, neonatalDischargeDate: '2025-02-10' },
    };
    await runner.manager.getRepository(Patient).save(clinical);
    config.set('DEMO_MODE', 'false');
    await service.freeze(clinicalId, { ...dto, cohort: 'synthetic-clinical-check' }, auth);
    const exportDto = {
      cohort: 'synthetic-clinical-check',
      protocolCode: 'check-protocol',
      institutionCode: 'check-institution',
    };
    await assert.rejects(service.exportJsonl(exportDto, auth), /deshabilitada/);
    config.set('ML_REAL_EXPORT_ENABLED', 'true');
    assert.equal(await service.exportJsonl(exportDto, auth), '');
    const visit = randomUUID();
    await runner.manager.getRepository(MotorAssessment).save({
      id: visit,
      patientId: clinicalId,
      assessmentDate: '2025-09-01',
      chronologicalAgeDays: 243,
      correctedAgeDays: 177,
      motorObservations: 'Synthetic documented result',
      evaluatorId: actor,
      validatedBy: actor,
      validatedAt: new Date(),
      bayleyResult: {
        assessorReference: 'synthetic-assessor',
        instrumentVersion: 'III',
        evidenceReference: 'synthetic-evidence',
        results: [
          {
            domain: 'gross_motor',
            category: 'altered',
            scoreType: 'category_only',
            interpretationRule: 'synthetic-rule',
          },
        ],
      },
    });
    await service.review(
      clinicalId,
      {
        assessmentId: visit,
        protocolCode: exportDto.protocolCode,
        institutionCode: exportDto.institutionCode,
        evidenceReference: 'synthetic-review-only',
        confirmDocumentedOutcome: true,
        confirmScientificEquivalence: true,
      },
      auth,
    );
    assert.equal(await service.exportJsonl(exportDto, auth), ''); // review does not grant consent
    for (const authorized of [true, false]) {
      await runner.query(
        `INSERT INTO research_authorizations
        (id,patient_id,protocol_code,institution_code,authorized,basis,evidence_reference,actor_id,created_at)
        VALUES ($1,$2,$3,$4,$5,'approved_secondary_use','synthetic-only',$6,clock_timestamp())`,
        [
          randomUUID(),
          clinicalId,
          exportDto.protocolCode,
          exportDto.institutionCode,
          authorized,
          actor,
        ],
      );
      const exported = await service.exportJsonl(exportDto, auth);
      if (authorized) {
        const approved = JSON.parse(exported);
        assert.equal(approved.outcome.gross_motor_abnormal, 1);
        assert.equal(approved.outcome.fine_motor_abnormal, null);
        assert.equal(approved.outcome.harmonization_approved, true);
        assert.equal(approved.is_simulated, false);
        if (process.env.NT_CHECK_REAL_JSONL_PATH)
          writeFileSync(process.env.NT_CHECK_REAL_JSONL_PATH, exported, 'utf8');
      } else assert.equal(exported, '');
    }
    console.log(
      'PASS: all migrations in isolated schema; persisted snapshot, unchanged after patient update; UPDATE/DELETE blocked; demo cannot become real; pseudonymized JSONL.',
    );
    console.log(
      'PASS: synthetic clinical fixtures require explicit review AND current authorization; revocation blocks subsequent export. No scientific approvals on actual records.',
    );
  } finally {
    await runner.rollbackTransaction();
    await runner.release();
    await ds.destroy();
  }
}
check().catch((error) => {
  console.error(
    'Integration check failed:',
    error instanceof Error ? error.message : 'unknown error',
  );
  process.exitCode = 1;
});
