import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateMotorAssessmentDto } from './dto/create-motor-assessment.dto';
import { CreatePatientDto } from './dto/create-patient.dto';

describe('patient DTO validation', () => {
  const validPatient = {
    anonymousCode: 'NT-TEST-01',
    birthDate: '2025-02-14',
    registeredSex: 'unknown',
    gestationalAgeWeeks: 30,
    gestationalAgeDays: 4,
    birthWeightGrams: 1450,
    birthRoute: 'unknown',
    apgarOneMinute: 7,
    apgarFiveMinutes: 8,
  };

  it('rejects missing required patient data', async () => {
    const errors = await validate(plainToInstance(CreatePatientDto, {}));
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['anonymousCode', 'birthDate', 'gestationalAgeWeeks']),
    );
  });

  it('rejects impossible clinical dates and non-premature gestation', async () => {
    const dateErrors = await validate(
      plainToInstance(CreatePatientDto, { ...validPatient, birthDate: '2025-02-31' }),
    );
    const gestationErrors = await validate(
      plainToInstance(CreatePatientDto, { ...validPatient, gestationalAgeWeeks: 40 }),
    );
    expect(dateErrors.map((error) => error.property)).toContain('birthDate');
    expect(gestationErrors.map((error) => error.property)).toContain('gestationalAgeWeeks');
  });

  it('requires an observation and valid date for motor follow-up', async () => {
    const errors = await validate(
      plainToInstance(CreateMotorAssessmentDto, { assessmentDate: '2026-03-26' }),
    );
    expect(errors.map((error) => error.property)).toContain('motorObservations');
  });

  it('rejects blank numerics and preserves unknown and zero distinctly', async () => {
    for (const missingValue of ['', '  ', false]) {
      const patient = plainToInstance(CreatePatientDto, {
        ...validPatient,
        apgarFiveMinutes: missingValue,
        hospitalStayDays: missingValue,
      });
      expect((await validate(patient)).map((error) => error.property)).toEqual(
        expect.arrayContaining(['apgarFiveMinutes', 'hospitalStayDays']),
      );
    }
    const patient = plainToInstance(CreatePatientDto, {
      ...validPatient,
      apgarFiveMinutes: null,
      hospitalStayDays: 0,
      clinicalProfile: { dataOrigin: 'demo', oxygenDurationDays: 0, oxygenDurationUnit: 'days' },
    });
    expect(await validate(patient)).toEqual([]);
    expect(patient).toMatchObject({ apgarFiveMinutes: null, hospitalStayDays: 0 });
  });

  it('requires instrument provenance and keeps unidentified editions available', async () => {
    const followup = {
      assessmentDate: '2025-06-09',
      motorObservations: 'Resultado transcrito.',
      observedResult: {
        instrument: 'Bayley',
        instrumentEdition: null,
        domain: 'Motor grueso',
        result: '0',
      },
    };
    expect(
      (await validate(plainToInstance(CreateMotorAssessmentDto, followup))).map(
        (error) => error.property,
      ),
    ).toContain('sourceReference');
    const complete = { ...followup, sourceReference: 'VISITA-04' };
    expect(await validate(plainToInstance(CreateMotorAssessmentDto, complete))).toEqual([]);
    const invalid = plainToInstance(CreateMotorAssessmentDto, {
      ...complete,
      observedResult: { ...complete.observedResult, gross_motor_abnormal: 1 },
    });
    expect(await validate(invalid, { whitelist: true, forbidNonWhitelisted: true })).toEqual(
      expect.arrayContaining([expect.objectContaining({ property: 'observedResult' })]),
    );
  });
});
