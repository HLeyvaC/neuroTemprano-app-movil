import { ConflictException } from '@nestjs/common';
import { ResearchService } from './research.service';
import { Patient } from './entities/patient.entity';
import { capturePredictors } from './research-data';

describe('Research snapshots and authorization', () => {
  const auth = {
    user: { id: 'admin-id', role: 'admin' as const, email: 'admin@test', displayName: 'Admin' },
    sessionId: 'session',
    csrfHash: 'csrf',
  };
  const protocol = {
    protocolCode: 'approved-protocol',
    institutionCode: 'institution',
    domain: 'gross_motor' as const,
    instrumentVersion: 'III' as const,
    interpretationRule: 'clinical-rule',
    definitionsVersion: 'clinical-definitions',
    minCorrectedAgeDays: 100,
    maxCorrectedAgeDays: 400,
  };
  const patient = {
    id: 'subject-id',
    isSimulated: false,
    birthDate: '2025-01-01',
    gestationalAgeWeeks: 30,
    gestationalAgeDays: 0,
    birthWeightGrams: 1200,
    apgarOneMinute: 7,
    apgarFiveMinutes: 8,
    clinicalProfile: {
      dataOrigin: 'clinical',
      sourceReference: 'source-ref',
      definitionsVersion: 'clinical-definitions',
      neonatalDischargeDate: '2025-02-01',
    },
  } as Patient;
  const visit = (category: 'normal' | 'altered') => ({
    id: 'visit-id',
    patientId: patient.id,
    assessmentDate: '2025-09-01',
    chronologicalAgeDays: 243,
    correctedAgeDays: 173,
    validatedAt: new Date(),
    validatedBy: 'doctor',
    researchPredictors: capturePredictors(patient),
    bayleyResult: {
      instrumentVersion: 'III',
      results: [{ domain: 'gross_motor', category, interpretationRule: 'clinical-rule' }],
    },
  });
  it('selects only the first eligible clinical outcome per patient and exports no operational identifiers', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ patient_id: patient.id, authorized: true }])
      .mockResolvedValueOnce([]);
    const manager = {
      getRepository: (entity: unknown) => ({
        find: jest
          .fn()
          .mockResolvedValue(entity === Patient ? [patient] : [visit('normal'), visit('altered')]),
      }),
      query,
    };
    const audit = { record: jest.fn() };
    const service = new ResearchService(
      {
        transaction: async (_level: string, work: (m: unknown) => Promise<unknown>) =>
          work(manager),
      } as never,
      { get: () => 'a'.repeat(64) } as never,
      audit as never,
    );
    const dataset = await service.createDataset(protocol, auth);
    expect(dataset.quality).toMatchObject({
      eligiblePatients: 1,
      labels: { normal: 1, altered: 0 },
    });
    const samples = JSON.parse(query.mock.calls[1][1][4]);
    expect(samples).toHaveLength(1);
    expect(samples[0].y).toBe(0);
    expect(samples[0].subjectId).toMatch(/^[a-f0-9]{64}$/);
    expect(samples[0]).not.toHaveProperty('patientId');
    expect(samples[0].X).not.toHaveProperty('birthDate');
  });
  it('excludes patients whose latest authorization is revoked', async () => {
    const manager = {
      getRepository: () => ({ find: jest.fn().mockResolvedValue([patient]) }),
      query: jest.fn().mockResolvedValue([{ patient_id: patient.id, authorized: false }]),
    };
    const service = new ResearchService(
      { manager } as never,
      {} as never,
      { record: jest.fn() } as never,
    );
    expect(await service.preview(protocol, auth)).toMatchObject({
      eligiblePatients: 0,
      excludedPatients: 1,
      exclusions: { missing_research_authorization: 1 },
    });
  });
  it('excludes a fictitious patient even with a clinical profile and authorization', async () => {
    const simulated = { ...patient, isSimulated: true };
    const manager = {
      getRepository: (entity: unknown) => ({
        find: jest.fn().mockResolvedValue(entity === Patient ? [simulated] : [visit('normal')]),
      }),
      query: jest.fn().mockResolvedValue([{ patient_id: patient.id, authorized: true }]),
    };
    const service = new ResearchService(
      { manager } as never,
      {} as never,
      { record: jest.fn() } as never,
    );
    expect(await service.preview(protocol, auth)).toMatchObject({
      eligiblePatients: 0,
      exclusions: { simulated_subject: 1 },
    });
  });
  it('excludes duplicate clinical source references instead of duplicating a subject', async () => {
    const other = { ...patient, id: 'other-subject-id' };
    const visits = [visit('normal'), { ...visit('altered'), patientId: other.id }];
    const manager = {
      getRepository: (entity: unknown) => ({
        find: jest.fn().mockResolvedValue(entity === Patient ? [patient, other] : visits),
      }),
      query: jest.fn().mockResolvedValue([
        { patient_id: patient.id, authorized: true },
        { patient_id: other.id, authorized: true },
      ]),
    };
    const service = new ResearchService(
      { manager } as never,
      {} as never,
      { record: jest.fn() } as never,
    );
    expect(await service.preview(protocol, auth)).toMatchObject({
      eligiblePatients: 1,
      excludedPatients: 1,
      exclusions: { duplicate_source_reference: 1 },
    });
  });
  it('does not allow a doctor to create snapshots even outside the controller', async () => {
    const service = new ResearchService({} as never, {} as never, {} as never);
    await expect(
      service.createDataset(protocol, { ...auth, user: { ...auth.user, role: 'doctor' } }),
    ).rejects.toThrow('administrador');
  });
  it('blocks export of a previously created snapshot after revocation', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ protocol, member_patient_ids: [patient.id] }])
      .mockResolvedValueOnce([{ patient_id: patient.id, authorized: false }]);
    const audit = { record: jest.fn() };
    const service = new ResearchService({ query } as never, {} as never, audit as never);
    await expect(service.exportDataset('dataset-id', auth)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(audit.record).toHaveBeenCalledWith(
      'research.export',
      'dataset',
      auth,
      expect.objectContaining({ outcome: 'denied' }),
    );
  });
});
