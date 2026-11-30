import { PatientsService } from './patients.service';
import { SimulationRiskProvider } from './simulation-risk.provider';
import { MotorAssessment } from './entities/motor-assessment.entity';
import { Patient } from './entities/patient.entity';

describe('PatientsService persistence events', () => {
  it('saves a creation event when a patient is registered', async () => {
    const patient = { id: 'patient-id', birthDate: '2025-02-14' };
    const patients = {
      create: jest.fn((value) => value),
      save: jest.fn().mockResolvedValue(patient),
    };
    const history = { save: jest.fn().mockResolvedValue(undefined) };
    const dataSource = {
      transaction: (work: (manager: unknown) => unknown) =>
        work({
          getRepository: (entity: unknown) => (entity === Patient ? patients : history),
        }),
    };
    const service = new PatientsService(
      patients as never,
      {} as never,
      {} as never,
      history as never,
      dataSource as never,
      new SimulationRiskProvider(),
      { record: jest.fn() } as never,
    );

    await service.create(
      {
        anonymousCode: 'NT-TEST-01',
        birthDate: '2025-02-14',
        registeredSex: 'unknown',
        gestationalAgeWeeks: 30,
        gestationalAgeDays: 4,
        birthWeightGrams: 1450,
        birthRoute: 'unknown',
        apgarOneMinute: 7,
        apgarFiveMinutes: 8,
        clinicalProfile: { dataOrigin: 'demo', oxygenDurationDays: 0 },
      },
      {
        user: { id: 'doctor-id', email: 'doctor@test', displayName: 'Doctor', role: 'doctor' },
        sessionId: 'session-id',
        csrfHash: 'hash',
      },
    );

    expect(history.save).toHaveBeenCalledWith(
      expect.objectContaining({ patientId: 'patient-id', eventType: 'patient.created' }),
    );
    expect(patients.create).toHaveBeenCalledWith(
      expect.objectContaining({
        isSimulated: true,
        clinicalProfile: { dataOrigin: 'demo', oxygenDurationDays: 0, oxygenDurationUnit: 'days' },
      }),
    );
  });
});

describe('Motor follow-up and historical ages', () => {
  const auth = {
    user: { id: 'doctor-id', role: 'doctor' as const, email: 'doctor@test', displayName: 'Doctor' },
    sessionId: 'session-id',
    csrfHash: 'hash',
  };

  function setup() {
    const patient = {
      id: 'patient-id',
      birthDate: '2025-01-01',
      gestationalAgeWeeks: 30,
      gestationalAgeDays: 4,
      isSimulated: true,
      clinicalProfile: { dataOrigin: 'demo', neonatalDischargeDate: '2025-01-10' },
    };
    const visits: unknown[] = [];
    const patients = {
      findOne: jest.fn().mockResolvedValue(patient),
      save: jest.fn(async (value) => value),
    };
    const assessments = {
      create: jest.fn((value) => value),
      save: jest.fn(async (value) => {
        visits.push(value);
        return value;
      }),
      find: jest.fn().mockResolvedValue(visits),
      findOne: jest.fn(async () => visits[0]),
    };
    const history = { save: jest.fn(), find: jest.fn().mockResolvedValue([]) };
    const dataSource = {
      transaction: (work: (manager: unknown) => unknown) =>
        work({
          getRepository: (entity: unknown) =>
            entity === Patient ? patients : entity === MotorAssessment ? assessments : history,
        }),
    };
    const service = new PatientsService(
      patients as never,
      assessments as never,
      { find: jest.fn().mockResolvedValue([]) } as never,
      history as never,
      dataSource as never,
      new SimulationRiskProvider(),
      { record: jest.fn() } as never,
    );
    return { patient, service, patients, assessments, history };
  }

  it('saves observed results without deriving labels or discharge predictors', async () => {
    const { patient, service, patients, history } = setup();
    const observedResult = {
      instrument: 'Bayley',
      instrumentEdition: null,
      domain: 'Motor grueso',
      result: '0',
    };
    const assessment = await service.createAssessment(
      patient.id,
      {
        assessmentDate: '2025-01-15',
        motorObservations: 'Resultado transcrito.',
        observedResult,
        sourceReference: 'VISITA-04',
      },
      auth,
    );
    expect(assessment).toMatchObject({
      observedResult,
      sourceReference: 'VISITA-04',
      bayleyResult: null,
      researchPredictors: null,
      chronologicalAge: { days: 14 },
      correctedAge: { days: -52, weeks: -7, remainingDays: -3, beforeTerm: true },
    });
    expect(patients.findOne).toHaveBeenCalledWith({
      where: { id: patient.id, ownerDoctorId: auth.user.id },
      lock: { mode: 'pessimistic_write' },
    });
    expect(history.save).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: patient.id,
        eventType: 'motor.assessment',
        occurredOn: '2025-01-15',
      }),
    );

    const note = await service.createAssessment(
      patient.id,
      {
        assessmentDate: '2025-01-16',
        motorObservations: 'Nota de seguimiento.',
      },
      auth,
    );
    expect(note).toMatchObject({
      observedResult: null,
      bayleyResult: null,
      researchPredictors: null,
    });
  });

  it('preserves the saved ages at the visit when the patient gestation is edited', async () => {
    const { patient, service } = setup();
    const visit = await service.createAssessment(
      patient.id,
      {
        assessmentDate: '2025-03-26',
        motorObservations: 'Dato documentado.',
      },
      auth,
    );
    await service.update(patient.id, { gestationalAgeWeeks: 32 }, auth);
    const detail = await service.detail(patient.id, auth);
    expect(detail.gestationalAgeWeeks).toBe(32);
    expect(detail.assessments[0]).toMatchObject({
      chronologicalAge: visit.chronologicalAge,
      correctedAge: visit.correctedAge,
    });
    expect(visit.chronologicalAge.days).toBe(84);
    expect(visit.correctedAge.days).toBe(18);
  });

  it('rejects new visits on or before discharge and edits moving discharge after a saved visit', async () => {
    const { patient, service, assessments } = setup();
    for (const assessmentDate of ['2025-01-09', '2025-01-10']) {
      await expect(
        service.createAssessment(
          patient.id,
          {
            assessmentDate,
            motorObservations: 'Dato documentado.',
          },
          auth,
        ),
      ).rejects.toThrow('posterior al alta');
    }
    expect(assessments.save).not.toHaveBeenCalled();

    await service.createAssessment(
      patient.id,
      {
        assessmentDate: '2025-02-01',
        motorObservations: 'Dato documentado.',
      },
      auth,
    );
    await expect(
      service.update(
        patient.id,
        {
          clinicalProfile: { dataOrigin: 'demo', neonatalDischargeDate: '2025-02-02' },
        },
        auth,
      ),
    ).rejects.toThrow('coherentes con los seguimientos');
    expect(patient.clinicalProfile.neonatalDischargeDate).toBe('2025-01-10');
  });
});
