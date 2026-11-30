import {
  assessmentExclusions,
  canonicalJson,
  capturePredictors,
  trainingFeatures,
  ResearchProtocol,
} from './research-data';
import type { Patient } from './entities/patient.entity';
import type { MotorAssessment } from './entities/motor-assessment.entity';

describe('Research dataset eligibility', () => {
  const protocol: ResearchProtocol = {
    protocolCode: 'test-v1',
    institutionCode: 'test-institution',
    domain: 'gross_motor',
    instrumentVersion: 'III',
    interpretationRule: 'test-rule',
    definitionsVersion: 'test-definitions',
    minCorrectedAgeDays: 100,
    maxCorrectedAgeDays: 400,
  };
  const patient = {
    id: 'private-id',
    anonymousCode: 'private-code',
    birthDate: '2025-01-01',
    gestationalAgeWeeks: 30,
    gestationalAgeDays: 0,
    birthWeightGrams: 1200,
    apgarOneMinute: 7,
    apgarFiveMinutes: 8,
    sepsis: 'unknown',
    anonymizedObservations: 'private-free-text',
    clinicalProfile: {
      dataOrigin: 'clinical',
      sourceReference: 'source-ref',
      definitionsVersion: 'test-definitions',
      neonatalDischargeDate: '2025-02-01',
    },
  } as Patient;
  function assessment(): MotorAssessment {
    return {
      assessmentDate: '2025-09-01',
      chronologicalAgeDays: 243,
      correctedAgeDays: 173,
      validatedAt: new Date(),
      validatedBy: 'doctor',
      researchPredictors: capturePredictors(patient),
      bayleyResult: {
        instrumentVersion: 'III',
        evidenceReference: 'evidence-ref',
        results: [
          {
            domain: 'gross_motor',
            category: 'altered',
            scoreType: 'category_only',
            interpretationRule: 'test-rule',
          },
        ],
      },
    } as MotorAssessment;
  }
  it('includes a validated, comparable result after the prediction date', () => {
    expect(assessmentExclusions(assessment(), protocol)).toEqual([]);
  });
  it('rejects simulated, unvalidated and missing labels', () => {
    const record = assessment();
    record.validatedAt = null;
    record.bayleyResult = null;
    record.researchPredictors!['dataOrigin'] = 'demo';
    expect(assessmentExclusions(record, protocol)).toEqual(
      expect.arrayContaining([
        'unvalidated_assessment',
        'nonclinical_source',
        'missing_clinical_outcome',
      ]),
    );
  });
  it('rejects outcome timing leakage and a different instrument', () => {
    const record = assessment();
    record.researchPredictors!['predictionDate'] = '2025-10-01';
    record.bayleyResult!.instrumentVersion = 'IV';
    expect(assessmentExclusions(record, protocol)).toEqual(
      expect.arrayContaining(['invalid_prediction_time', 'instrument_mismatch']),
    );
  });
  it('does not export private fields or predictions and preserves unknown values', () => {
    const snapshot = capturePredictors(patient);
    (snapshot['features'] as Record<string, unknown>)['birthDate'] = patient.birthDate;
    const features = trainingFeatures(snapshot);
    expect(features['sepsis']).toBe('unknown');
    for (const key of [
      'birthDate',
      'anonymousCode',
      'anonymizedObservations',
      'riskLevel',
      'patientId',
    ])
      expect(features).not.toHaveProperty(key);
  });
  it('canonical hashes are independent of JSONB property order', () => {
    expect(canonicalJson({ b: 1, a: { z: 2, a: 0 } })).toBe(
      canonicalJson({ a: { a: 0, z: 2 }, b: 1 }),
    );
  });
});
