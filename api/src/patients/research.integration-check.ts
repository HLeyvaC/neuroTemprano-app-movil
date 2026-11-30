/** Verificación local con datos sintéticos dentro de una transacción que siempre se revierte.
 * Ejecutar: pnpm exec ts-node --transpile-only src/patients/research.integration-check.ts
 * No publica identificadores ni altera registros clínicos existentes.
 */
import ds from '../database/data-source';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { Patient } from './entities/patient.entity';
import { MotorAssessment } from './entities/motor-assessment.entity';
import { PatientHistoryEvent } from './entities/patient-history-event.entity';
import { RiskEstimate } from './entities/risk-estimate.entity';
import { PatientsService } from './patients.service';
import { ResearchService } from './research.service';
import { SimulationRiskProvider } from './simulation-risk.provider';
import { ConflictException } from '@nestjs/common';
import type { AuthContext } from '../auth/auth.types';
import { strict as assert } from 'node:assert';

async function check() {
  await ds.initialize();
  const runner = ds.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  try {
    const [actor] = await runner.query("SELECT id FROM doctors WHERE role = 'admin' LIMIT 1");
    if (!actor) throw new Error('An existing administrator is required for the integration check');
    const manager = runner.manager;
    const facade = {
      manager,
      query: manager.query.bind(manager),
      transaction: async (first: unknown, second?: (m: unknown) => Promise<unknown>) =>
        typeof first === 'function' ? first(manager) : second!(manager),
    };
    const audit = { record: async () => undefined };
    const auth = {
      user: {
        id: actor.id,
        role: 'admin',
        displayName: 'Synthetic check',
        email: 'check@example.invalid',
      },
      sessionId: 'synthetic',
      csrfHash: 'synthetic',
    } as AuthContext;
    const patients = new PatientsService(
      manager.getRepository(Patient),
      manager.getRepository(MotorAssessment),
      manager.getRepository(RiskEstimate),
      manager.getRepository(PatientHistoryEvent),
      facade as never,
      new SimulationRiskProvider(),
      audit as never,
      new ConfigService({ DEMO_MODE: 'false' }),
    );
    const research = new ResearchService(facade as never, new ConfigService(), audit as never);
    const patient = await patients.create(
      {
        anonymousCode: 'CHECK-' + randomUUID().slice(0, 8),
        birthDate: '2025-01-01',
        registeredSex: 'female',
        gestationalAgeWeeks: 30,
        gestationalAgeDays: 0,
        birthWeightGrams: 1200,
        birthRoute: 'cesarean',
        apgarOneMinute: 7,
        apgarFiveMinutes: 8,
        clinicalProfile: {
          dataOrigin: 'clinical',
          sourceReference: 'synthetic-check',
          definitionsVersion: 'synthetic-definitions',
          neonatalDischargeDate: '2025-02-01',
        },
      },
      auth,
    );
    if (!patient) throw new Error('Patient creation failed');
    const result = {
      instrumentVersion: 'III' as const,
      assessorReference: 'synthetic-assessor',
      evidenceReference: 'synthetic-evidence',
      results: [
        {
          domain: 'gross_motor' as const,
          category: 'altered' as const,
          scoreType: 'category_only',
          interpretationRule: 'synthetic-rule',
        },
      ],
    };
    const assessment = await patients.createAssessment(
      patient.id,
      {
        assessmentDate: '2025-09-01',
        motorObservations: 'Synthetic integration check only.',
        bayleyResult: result,
      },
      auth,
    );
    const protocol = {
      protocolCode: 'synthetic-check',
      institutionCode: 'synthetic-institution',
      domain: 'gross_motor' as const,
      instrumentVersion: 'III' as const,
      interpretationRule: 'synthetic-rule',
      definitionsVersion: 'synthetic-definitions',
      minCorrectedAgeDays: 100,
      maxCorrectedAgeDays: 400,
    };
    assert.equal((await research.preview(protocol, auth)).eligiblePatients, 0);
    await research.authorize(
      patient.id,
      {
        protocolCode: protocol.protocolCode,
        institutionCode: protocol.institutionCode,
        authorized: true,
        basis: 'guardian_consent',
        evidenceReference: 'synthetic-reference',
      },
      auth,
    );
    assert.equal((await research.preview(protocol, auth)).eligiblePatients, 0);
    await research.validate(patient.id, assessment.id, auth);
    assert.equal((await research.preview(protocol, auth)).eligiblePatients, 1);
    const dataset = await research.createDataset(protocol, auth);
    const exported = await research.exportDataset(dataset.id, auth);
    assert.equal(exported.samples.length, 1);
    assert.equal(exported.samples[0].y, 1);
    assert.equal(exported.samples[0].X.gestationalAgeDays, 210);
    assert.equal('birthDate' in exported.samples[0].X, false);
    await manager.query('SAVEPOINT duplicate_check');
    await assert.rejects(
      () =>
        patients.createAssessment(
          patient.id,
          {
            assessmentDate: '2025-09-01',
            motorObservations: 'Synthetic duplicate.',
            bayleyResult: result,
          },
          auth,
        ),
      ConflictException,
    );
    await manager.query('ROLLBACK TO SAVEPOINT duplicate_check');
    await research.authorize(
      patient.id,
      {
        protocolCode: protocol.protocolCode,
        institutionCode: protocol.institutionCode,
        authorized: false,
        basis: 'guardian_consent',
        evidenceReference: 'synthetic-revocation',
      },
      auth,
    );
    assert.equal((await research.preview(protocol, auth)).eligiblePatients, 0);
    await assert.rejects(() => research.exportDataset(dataset.id, auth), ConflictException);
    console.log(
      'PASS: capture, authorization, clinical validation, snapshot, duplicate prevention, revocation. Transaction rolled back.',
    );
  } finally {
    await runner.rollbackTransaction();
    await runner.release();
    await ds.destroy();
  }
}
void check().catch((error: unknown) => {
  console.error('Integration check failed:', error instanceof Error ? error.name : 'unknown');
  process.exitCode = 1;
});
