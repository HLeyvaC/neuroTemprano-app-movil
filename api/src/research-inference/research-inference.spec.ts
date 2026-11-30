import { INestApplication, UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { createHash } from 'node:crypto';
import { AuditService } from '../auth/audit.service';
import { AuditEvent } from '../auth/entities/audit-event.entity';
import { AuthService } from '../auth/auth.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CsrfGuard } from '../auth/csrf.guard';
import { SESSION_COOKIE, CSRF_COOKIE } from '../auth/auth.constants';
import { DischargeController } from '../patients/discharge.controller';
import { DischargeService } from '../patients/discharge.service';
import { mlConfiguration } from './ml-configuration';
import { ResearchInferenceController } from './research-inference.controller';
import { ResearchInferenceService } from './research-inference.service';
import { StandaloneResearchService } from './standalone-research.service';

// HTTP route integration with REAL guards and validation; Python fetch and
// session/traceability repositories are explicitly simulated. No database is connected.
describe('Research inference HTTP route (Python, session and persistence mocked)', () => {
  let app: INestApplication;
  let fetchMock: jest.SpiedFunction<typeof fetch>;
  const token = 'synthetic-csrf';
  const input = {
    schema_version: 'nt-discharge-v0.1',
    research_use_confirmed: true,
    features: {
      gestational_age_weeks: 32,
      birth_weight_g: 1500,
      apgar_5min: 8,
      sex: 'female',
      hospitalization_days: 19,
      oxygen_days: 4,
    },
  };
  const output = {
    model_version: 'mi_motor_grueso_v001:logistic_regression_sigmoid',
    schema_version: 'nt-discharge-v0.1',
    target: 'gross_motor_abnormal',
    horizon: 'observed_followup_mixed_ages_not_fixed_24_months',
    research_score: 0.25,
    clinical_risk_percent: null,
    clinical_approval: false,
    status: 'research_candidate',
    missing_predictors: [],
    warnings: ['Respuesta simulada para prueba de transporte; no diagnóstico.'],
  };
  const headers = {
    Cookie: `${SESSION_COOKIE}=synthetic-session; ${CSRF_COOKIE}=${token}`,
    'x-csrf-token': token,
  };
  const createdAt = new Date('2026-01-02T03:04:05Z');
  const save = jest.fn((event: AuditEvent) => ({ ...event, createdAt }));
  const query = jest.fn();
  const dischargePredict = jest.fn();
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ResearchInferenceController, DischargeController],
      providers: [
        ResearchInferenceService,
        StandaloneResearchService,
        AuditService,
        { provide: getRepositoryToken(AuditEvent), useValue: { save } },
        { provide: DataSource, useValue: { query } },
        { provide: DischargeService, useValue: { predict: dischargePredict } },
        {
          provide: ConfigService,
          useValue: new ConfigService({
            ML_API_URL: 'http://127.0.0.1:8001',
            ML_API_TIMEOUT_MS: 100,
          }),
        },
        {
          provide: AuthService,
          useValue: {
            authenticate: async (cookie: string) => {
              if (cookie !== 'synthetic-session') throw new UnauthorizedException();
              return {
                user: { id: 'synthetic-doctor', role: 'doctor' },
                sessionId: 'synthetic',
                csrfHash: createHash('sha256').update(token).digest('hex'),
              };
            },
          },
        },
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: APP_GUARD, useClass: CsrfGuard },
      ],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });
  beforeEach(() => {
    save.mockClear();
    query.mockReset();
    dischargePredict.mockReset();
    fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(output));
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    await app?.close();
  });
  const post = (body: object) =>
    request(app.getHttpServer()).post('/api/research/predictions').set(headers).send(body);

  it('sends only the canonical contract and persists an exact research result with its provenance', async () => {
    const result = await post({ ...input, is_simulated: true }).expect(200);
    const metadata = {
      features: input.features,
      isSimulated: true,
      predictionTime: 'neonatal_discharge',
      protocolId: 'nt-discharge-bayley-exploratory-v0.1',
    };
    expect(result.body).toEqual({
      ...output,
      ...metadata,
      id: expect.any(String),
      actorId: 'synthetic-doctor',
      createdAt: createdAt.toISOString(),
    });
    expect(String(fetchMock.mock.calls[0][0])).toBe('http://127.0.0.1:8001/predict');
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual(input);
    expect(fetchMock.mock.calls[0][1]?.redirect).toBe('error');
    expect(save).toHaveBeenCalledWith({
      id: result.body.id,
      actorDoctorId: 'synthetic-doctor',
      action: 'research.predict.standalone',
      resourceType: 'research_prediction',
      resourceId: null,
      outcome: 'success',
      metadata: { ...metadata, result: output },
      ipAddress: null,
    });
    expect(JSON.stringify(save.mock.calls)).not.toMatch(/synthetic-csrf|synthetic-session/);
  });
  it('reads standalone history only for the authenticated actor', async () => {
    const saved = [{ id: 'synthetic-query', result: output }];
    query.mockResolvedValueOnce(saved);
    const result = await request(app.getHttpServer())
      .get('/api/research/predictions')
      .set('Cookie', `${SESSION_COOKIE}=synthetic-session`)
      .expect(200);
    expect(result.body).toEqual(saved);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('WHERE actor_doctor_id=$1'), [
      'synthetic-doctor',
      'research.predict.standalone',
      'research_prediction',
    ]);
    await request(app.getHttpServer()).get('/api/research/predictions').expect(401);
    expect(query).toHaveBeenCalledTimes(1);
  });
  it.each(['gestational_age_weeks', 'birth_weight_g'])(
    'rejects missing essential %s before fetching',
    async (key) => {
      const features: Record<string, unknown> = { ...input.features };
      delete features[key];
      await post({ ...input, features }).expect(422);
      await post({ ...input, features: { ...features, [key]: null } }).expect(422);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
  it.each([
    { gestational_age_weeks: 37 },
    { birth_weight_g: 0 },
    { birth_weight_g: '1500' },
    { birth_weight_g: true },
    { apgar_5min: 8.5 },
    { sex: 'unknown' },
    { oxygen_days: -1 },
    { hospitalization_days: 366 },
    { unknown_field: 1 },
  ])('rejects invalid predictors %j with 422', async (patch) => {
    await post({ ...input, features: { ...input.features, ...patch } }).expect(422);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each([
    { schema_version: 'wrong' },
    { research_use_confirmed: false },
    { features: null },
    { features: [] },
    { patientId: 'not-accepted' },
    { is_simulated: 'true' },
    { is_simulated: null },
  ])('rejects invalid envelopes %j', async (patch) => {
    await post({ ...input, ...patch }).expect(422);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('preserves optional missingness as null, without invented zeroes', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        ...output,
        missing_predictors: ['apgar_5min', 'sex', 'hospitalization_days', 'oxygen_days'],
      }),
    );
    await post({ ...input, features: { gestational_age_weeks: 32, birth_weight_g: 1500 } }).expect(
      200,
    );
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).features).toEqual({
      gestational_age_weeks: 32,
      birth_weight_g: 1500,
      apgar_5min: null,
      sex: null,
      hospitalization_days: null,
      oxygen_days: null,
    });
  });
  it('keeps independent durations without inventing oxygen/ventilation equivalence', async () => {
    await post({ ...input, features: { ...input.features, oxygen_days: 20 } }).expect(200);
  });
  it('preserves an observed zero separately from an unknown value in both request and trace', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ ...output, missing_predictors: ['apgar_5min'] }),
    );
    const features = { ...input.features, apgar_5min: null, oxygen_days: 0 };
    await post({ ...input, features }).expect(200);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).features).toEqual(features);
    expect(save.mock.calls[0][0].metadata).toMatchObject({ features, isSimulated: null });
  });
  it('maps Python 422 to 422 without echoing potentially sensitive upstream detail', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ detail: 'sensitive upstream detail' }, { status: 422 }),
    );
    const result = await post(input).expect(422);
    expect(JSON.stringify(result.body)).not.toContain('sensitive upstream detail');
  });
  it('maps connection failure and Python 503 to 503', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('ECONNREFUSED'));
    await post(input).expect(503);
    fetchMock.mockResolvedValueOnce(new Response('', { status: 503 }));
    await post(input).expect(503);
  });
  it('returns 504 when the configured abort signal expires', async () => {
    fetchMock.mockImplementationOnce(
      async (_url, options) =>
        new Promise((_resolve, reject) => {
          const signal = options!.signal!;
          signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        }),
    );
    await post(input).expect(504);
  });
  it('returns 504 when only the response body stalls', async () => {
    fetchMock.mockImplementationOnce(async (_url, options) => {
      const signal = options!.signal!;
      const body = new ReadableStream({
        start(controller) {
          signal.addEventListener('abort', () => controller.error(signal.reason), { once: true });
        },
      });
      return new Response(body);
    });
    await post(input).expect(504);
    expect(save).not.toHaveBeenCalled();
  });
  it('rejects unexpected HTTP status and clinically approved or malformed output', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 500 }));
    await post(input).expect(502);
    fetchMock.mockResolvedValueOnce(new Response('not-json', { status: 200 }));
    await post(input).expect(502);
    fetchMock.mockResolvedValueOnce(Response.json({ ...output, clinical_approval: true }));
    await post(input).expect(502);
    expect(save).not.toHaveBeenCalled();
  });
  it.each([
    { model_version: 'unknown-model' },
    { target: 'fine_motor_abnormal' },
    { horizon: 'fixed_24_months' },
    { missing_predictors: ['oxygen_days'] },
  ])('rejects an inconsistent or out-of-scope upstream result %j', async (patch) => {
    fetchMock.mockResolvedValueOnce(Response.json({ ...output, ...patch }));
    await post(input).expect(502);
    expect(save).not.toHaveBeenCalled();
  });
  it('requires an authenticated session', async () => {
    await request(app.getHttpServer()).post('/api/research/predictions').send(input).expect(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('requires the existing session-bound CSRF token', async () => {
    await request(app.getHttpServer())
      .post('/api/research/predictions')
      .set('Cookie', `${SESSION_COOKIE}=synthetic-session`)
      .send(input)
      .expect(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('requires session, CSRF and explicit research confirmation on a patient consultation', async () => {
    const url = '/api/patients/1f2a3d45-ced9-45e9-9c72-268fc70b3e85/research-predictions';
    const body = { research_use_confirmed: true };
    await request(app.getHttpServer()).post(url).send(body).expect(401);
    await request(app.getHttpServer())
      .post(url)
      .set('Cookie', `${SESSION_COOKIE}=synthetic-session`)
      .send(body)
      .expect(403);
    for (const dto of [
      {},
      { research_use_confirmed: false },
      { ...body, features: input.features },
    ])
      await request(app.getHttpServer()).post(url).set(headers).send(dto).expect(400);
    expect(dischargePredict).not.toHaveBeenCalled();
    dischargePredict.mockResolvedValue(output);
    await request(app.getHttpServer()).post(url).set(headers).send(body).expect(201);
    expect(dischargePredict).toHaveBeenCalledTimes(1);
  });
});

describe('ML configuration', () => {
  it('defaults to local Python and a bounded timeout', () => {
    expect(mlConfiguration(undefined, undefined).timeout).toBe(3000);
    expect(mlConfiguration(undefined, undefined).url.origin).toBe('http://127.0.0.1:8001');
  });
  it.each([
    'https://example.com',
    'http://0.0.0.0:8001',
    'http://user:pass@127.0.0.1:8001',
    'http://127.0.0.1:8001/predict',
  ])('rejects nonlocal or ambiguous URL %s', (url) => {
    expect(() => mlConfiguration(url, 3000)).toThrow('ML_API_URL');
  });
  it.each([0, -1, 30001, 1.5, 'not-a-timeout'])('rejects invalid timeout %s', (timeout) => {
    expect(() => mlConfiguration(undefined, timeout)).toThrow('ML_API_TIMEOUT_MS');
  });
});
