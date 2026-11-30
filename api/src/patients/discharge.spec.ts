import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ResearchInferenceService } from '../research-inference/research-inference.service';
import { DischargeService } from './discharge.service';
import { dischargeFeatures, isResearchPrediction } from './discharge-contract';
import { FreezeDischargeDto } from './dto/discharge.dto';
import { CreateMotorAssessmentDto } from './dto/create-motor-assessment.dto';
import type { Patient } from './entities/patient.entity';

const auth = {
  user: { id: 'actor', role: 'admin' as const, email: 'test@test', displayName: 'Test' },
  sessionId: '',
  csrfHash: '',
};
const features = {
  gestational_age_weeks: 30 + 4 / 7,
  birth_weight_g: 1400,
  apgar_5min: null,
  sex: null,
  hospitalization_days: 40,
  oxygen_days: null,
};
const snapshot = {
  id: 'snapshot',
  patient_id: 'patient',
  subject_key: 'stable-subject',
  cohort: 'demo-v1',
  is_simulated: true,
  prediction_at: '2025-02-10T00:00:00Z',
  features_available_at: '2025-02-10T00:00:00Z',
  features,
};
const response = {
  schema_version: 'nt-discharge-v0.1',
  status: 'research_candidate',
  model_version: 'mi_motor_grueso_v001:logistic_regression_sigmoid',
  target: 'gross_motor_abnormal',
  horizon: 'observed_followup_mixed_ages_not_fixed_24_months',
  research_score: 0.3,
  clinical_risk_percent: null,
  clinical_approval: false,
  warnings: ['Research only'],
  missing_predictors: ['apgar_5min', 'sex', 'oxygen_days'],
};
function setup(config: Record<string, unknown> = {}) {
  const query = jest.fn().mockResolvedValue([]);
  const manager = { query, getRepository: () => ({ findOne: async () => ({ id: 'patient' }) }) };
  const ds = {
    query,
    manager,
    transaction: async (first: unknown, work?: (m: unknown) => unknown) =>
      typeof first === 'function' ? first(manager) : work!(manager),
  };
  const audit = { record: jest.fn() };
  const configService = new ConfigService(config);
  const service = new DischargeService(
    ds as never,
    configService,
    audit as never,
    new ResearchInferenceService(configService),
  );
  return { service, query, audit, manager };
}
describe('Discharge research contract and boundaries', () => {
  afterEach(() => jest.restoreAllMocks());
  it('converts explicit weeks and days and preserves nulls without substituting NICU or ventilation', () => {
    const p = {
      gestationalAgeWeeks: 30,
      gestationalAgeDays: 4,
      birthWeightGrams: 1400,
      registeredSex: 'unknown',
      hospitalStayDays: 40,
      nicu: 'yes',
      mechanicalVentilation: 'yes',
    } as Patient;
    expect(dischargeFeatures(p)).toEqual(features);
    expect(
      dischargeFeatures({ ...p, gestationalAgeDays: null } as never).gestational_age_weeks,
    ).toBeNull();
    expect(() => dischargeFeatures({ ...p, birthWeightGrams: 9000 })).toThrow();
    expect(() => dischargeFeatures({ ...p, gestationalAgeWeeks: 34.5 })).toThrow();
  });
  it('rejects protected client flags and timestamps without timezone using the production validation options', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const data = {
      predictionAt: '2025-02-10T00:00:00Z',
      featuresAvailableAt: '2025-02-10T00:00:00Z',
      sourceReference: 'source-ref',
      cohort: 'demo-v1',
      confirmAtDischarge: true,
    };
    for (const extra of [
      { training_authorized: true },
      { quality_approved: true },
      { harmonization_approved: true },
      { is_simulated: false },
    ])
      await expect(
        pipe.transform({ ...data, ...extra }, { type: 'body', metatype: FreezeDischargeDto }),
      ).rejects.toThrow();
    await expect(
      pipe.transform(
        { ...data, predictionAt: '2025-02-10T00:00:00' },
        { type: 'body', metatype: FreezeDischargeDto },
      ),
    ).rejects.toThrow();
  });
  it('rejects explicitly model-derived outcome labels', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    await expect(
      pipe.transform(
        {
          assessmentDate: '2025-09-01',
          motorObservations: 'Documented',
          bayleyResult: {
            derivedFromModel: true,
            assessorReference: 'documented-assessor',
            instrumentVersion: 'III',
            evidenceReference: 'source-ref',
            results: [
              {
                domain: 'gross_motor',
                category: 'altered',
                scoreType: 'category_only',
                interpretationRule: 'rule-v1',
              },
            ],
          },
        },
        { type: 'body', metatype: CreateMotorAssessmentDto },
      ),
    ).rejects.toThrow();
  });
  it('rejects clinical probability or malformed model responses', () => {
    expect(isResearchPrediction(response)).toBe(true);
    expect(isResearchPrediction({ ...response, clinical_risk_percent: 30 })).toBe(false);
    expect(isResearchPrediction({ ...response, research_score: 2 })).toBe(false);
    expect(isResearchPrediction({ ...response, clinical_approval: true })).toBe(false);
  });
  it('returns unavailable on network failure and never persists a fabricated score', async () => {
    const { service, query } = setup();
    jest.spyOn(service, 'get').mockResolvedValue(snapshot);
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    await expect(service.predict('patient', auth)).rejects.toMatchObject({ status: 503 });
    expect(query).not.toHaveBeenCalled();
  });
  it('returns no candidate on Python 503, without simulator fallback', async () => {
    const { service, query } = setup();
    jest.spyOn(service, 'get').mockResolvedValue(snapshot);
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 503 }));
    await expect(service.predict('patient', auth)).rejects.toMatchObject({ status: 503 });
    expect(query).not.toHaveBeenCalled();
  });
  it('passes a bounded abort signal and handles an expired timeout', async () => {
    const { service, query } = setup({ ML_API_TIMEOUT_MS: 100 });
    jest.spyOn(service, 'get').mockResolvedValue(snapshot);
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options) => {
      const signal = options!.signal!;
      expect(signal).toBeInstanceOf(AbortSignal);
      await new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      });
      throw new Error('timeout did not abort');
    });
    await expect(service.predict('patient', auth)).rejects.toMatchObject({ status: 504 });
    expect(query).not.toHaveBeenCalled();
  });
  it('does not persist a malformed response', async () => {
    const { service, query } = setup();
    jest.spyOn(service, 'get').mockResolvedValue(snapshot);
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ ...response, clinical_approval: true }));
    await expect(service.predict('patient', auth)).rejects.toMatchObject({ status: 502 });
    expect(query).not.toHaveBeenCalled();
  });
  it('scopes snapshot access by owner on the server', async () => {
    const { service, manager, query } = setup();
    const findOne = jest.fn().mockResolvedValue(null);
    jest.spyOn(manager, 'getRepository').mockReturnValue({ findOne });
    const unauthorized = { ...auth, user: { ...auth.user, id: 'other', role: 'doctor' as const } };
    await expect(service.get('patient', unauthorized)).rejects.toThrow('no encontrado');
    await expect(service.predict('patient', unauthorized)).rejects.toThrow('no encontrado');
    await expect(service.predictions('patient', unauthorized)).rejects.toThrow('no encontrado');
    expect(findOne).toHaveBeenCalledWith({ where: { id: 'patient', ownerDoctorId: 'other' } });
    expect(query).not.toHaveBeenCalled();
  });
  it('persists a validated score linked to the immutable snapshot', async () => {
    const { service, query, audit, manager } = setup();
    const createdAt = new Date('2026-01-02T00:00:00Z');
    query.mockResolvedValueOnce([{ createdAt }]);
    jest.spyOn(service, 'get').mockResolvedValue(snapshot);
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(response));
    const result = await service.predict('patient', auth);
    expect(result).toMatchObject({
      ...response,
      snapshotId: 'snapshot',
      patientId: 'patient',
      actorId: 'actor',
      createdAt,
      features,
      isSimulated: true,
      predictionTime: 'neonatal_discharge',
      protocolId: 'nt-discharge-bayley-exploratory-v0.1',
    });
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toMatchObject({
      schema_version: 'nt-discharge-v0.1',
      features,
    });
    expect(query.mock.calls[0][1]).toEqual([
      result.id,
      'snapshot',
      JSON.stringify(response),
      'actor',
    ]);
    expect(audit.record).toHaveBeenCalledWith(
      'discharge.predict',
      'patient',
      auth,
      { resourceId: 'patient', metadata: { predictionId: result.id } },
      manager,
    );
  });
  it('reads historical provenance and the original result using the frozen snapshot', async () => {
    const { service, query } = setup();
    const row = {
      id: 'prediction',
      snapshotId: 'snapshot',
      patientId: 'patient',
      actorId: 'actor',
      createdAt: new Date('2026-01-02T00:00:00Z'),
      features,
      isSimulated: true,
      result: response,
    };
    query.mockResolvedValueOnce([row]);
    await expect(service.predictions('patient', auth)).resolves.toEqual([
      {
        ...row,
        predictionTime: 'neonatal_discharge',
        protocolId: 'nt-discharge-bayley-exploratory-v0.1',
      },
    ]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('s.features'), ['patient']);
  });
  it('does not call Python for missing required predictors', async () => {
    const { service } = setup();
    jest
      .spyOn(service, 'get')
      .mockResolvedValue({ ...snapshot, features: { ...features, birth_weight_g: null } });
    const fetch = jest.spyOn(globalThis, 'fetch');
    await expect(service.predict('patient', auth)).rejects.toMatchObject({ status: 422 });
    expect(fetch).not.toHaveBeenCalled();
  });
  it('enforces export role and real export disabled in the service', async () => {
    const { service } = setup({ DEMO_MODE: 'false', ML_REAL_EXPORT_ENABLED: 'false' });
    const dto = { cohort: 'local', protocolCode: 'proto', institutionCode: 'inst' };
    await expect(
      service.exportJsonl(dto, { ...auth, user: { ...auth.user, role: 'doctor' } }),
    ).rejects.toThrow('administrador');
    await expect(service.exportJsonl(dto, auth)).rejects.toThrow('deshabilitada');
  });
  it('exports one pseudonymized demo row with false approvals and excludes it from real export', async () => {
    const { service, query } = setup({ DEMO_MODE: 'true', RESEARCH_PSEUDONYM_KEY: 'x'.repeat(40) });
    query.mockResolvedValueOnce([snapshot]).mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    const dto = { cohort: 'demo-v1', protocolCode: 'proto', institutionCode: 'inst' };
    const row = JSON.parse(await service.exportJsonl(dto, auth));
    expect(row).toMatchObject({
      schema_version: 'nt-discharge-v0.1',
      is_simulated: true,
      quality_approved: false,
      training_authorized: false,
      outcome: null,
    });
    expect(row.subject_key).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(row)).not.toContain('patient');
    const real = setup({
      DEMO_MODE: 'false',
      ML_REAL_EXPORT_ENABLED: 'true',
      RESEARCH_PSEUDONYM_KEY: 'x'.repeat(40),
    });
    real.query.mockResolvedValueOnce([snapshot]);
    expect(await real.service.exportJsonl(dto, auth)).toBe('');
  });
});
