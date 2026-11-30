import type { Patient } from './entities/patient.entity';
import type { MotorAssessment } from './entities/motor-assessment.entity';
import { calendarDaysBetween } from './age-calculation';

export const RESEARCH_SCHEMA_VERSION = 'neonatal-discharge-v1';
export const PROFILE_FLAGS = [
  'maternalDiabetes',
  'preeclampsia',
  'maternalHypothyroidism',
  'prematureRuptureOfMembranes',
  'intrauterineGrowthRestriction',
  'pregnancyComplication',
  'maternalMedicationExposure',
  'pneumothorax',
  'necrotizingEnterocolitis',
  'patentDuctusArteriosus',
  'jaundice',
  'meningitis',
  'seizures',
  'bronchopulmonaryDysplasia',
  'resuscitationAtBirth',
  'surfactant',
  'nonInvasiveVentilation',
  'congenitalAnomaly',
  'cultureNegativeSepsis',
] as const;
export const FEATURE_KEYS = [
  'registeredSex',
  'gestationalAgeDays',
  'birthWeightGrams',
  'birthRoute',
  'apgarOneMinute',
  'apgarFiveMinutes',
  'hospitalStayDays',
  'nicu',
  'mechanicalVentilation',
  'oxygenTherapy',
  'sepsis',
  'intraventricularHemorrhage',
  'periventricularLeukomalacia',
  ...PROFILE_FLAGS,
  'bloodCulture',
  'csfCulture',
  'maternalUltrasound',
  'resuscitationType',
  'oxygenDurationDays',
  'headCircumferenceCm',
] as const;

export function trainingFeatures(snapshot: Record<string, unknown>): Record<string, unknown> {
  const features = snapshot['features'] as Record<string, unknown> | undefined;
  return Object.fromEntries(FEATURE_KEYS.map((key) => [key, features?.[key] ?? null]));
}

/** Serialización canónica para que el hash no dependa del orden de las claves de JSONB. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (value !== null && typeof value === 'object')
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map(
          (key) =>
            JSON.stringify(key) + ':' + canonicalJson((value as Record<string, unknown>)[key]),
        )
        .join(',') +
      '}'
    );
  return JSON.stringify(value);
}

/** Lista positiva de predictores: excluye textos, identificadores, fechas exactas y predicciones. */
export function capturePredictors(patient: Patient): Record<string, unknown> {
  const profile = patient.clinicalProfile;
  const features: Record<string, unknown> = {
    registeredSex: patient.registeredSex,
    gestationalAgeDays: patient.gestationalAgeWeeks * 7 + patient.gestationalAgeDays,
    birthWeightGrams: patient.birthWeightGrams,
    birthRoute: patient.birthRoute,
    apgarOneMinute: patient.apgarOneMinute,
    apgarFiveMinutes: patient.apgarFiveMinutes,
    hospitalStayDays: patient.hospitalStayDays ?? null,
  };
  for (const key of [
    'nicu',
    'mechanicalVentilation',
    'oxygenTherapy',
    'sepsis',
    'intraventricularHemorrhage',
    'periventricularLeukomalacia',
  ] as const)
    features[key] = patient[key] ?? null;
  for (const key of PROFILE_FLAGS) features[key] = profile?.[key] ?? null;
  for (const key of [
    'bloodCulture',
    'csfCulture',
    'maternalUltrasound',
    'resuscitationType',
    'oxygenDurationDays',
    'headCircumferenceCm',
  ] as const)
    features[key] = profile?.[key] ?? null;
  return {
    schemaVersion: RESEARCH_SCHEMA_VERSION,
    dataOrigin: profile?.dataOrigin ?? 'unknown',
    sourceReference: profile?.sourceReference ?? null,
    definitionsVersion: profile?.definitionsVersion ?? null,
    predictionDate: profile?.neonatalDischargeDate ?? null,
    birthDate: patient.birthDate,
    features,
    capturedAt: new Date().toISOString(),
  };
}

export interface ResearchProtocol {
  protocolCode: string;
  institutionCode: string;
  domain: 'fine_motor' | 'gross_motor';
  instrumentVersion: 'III' | 'IV';
  interpretationRule: string;
  definitionsVersion: string;
  minCorrectedAgeDays: number;
  maxCorrectedAgeDays: number;
}

/** Elegibilidad conservadora: un registro desconocido, simulado o sin etiqueta se excluye. */
export function assessmentExclusions(
  assessment: MotorAssessment,
  protocol: ResearchProtocol,
): string[] {
  const reasons: string[] = [];
  const snapshot = assessment.researchPredictors;
  const result = assessment.bayleyResult?.results.find((v) => v.domain === protocol.domain);
  if (!assessment.validatedAt || !assessment.validatedBy) reasons.push('unvalidated_assessment');
  if (!snapshot || snapshot['schemaVersion'] !== RESEARCH_SCHEMA_VERSION)
    reasons.push('missing_predictor_snapshot');
  if (snapshot?.['dataOrigin'] !== 'clinical') reasons.push('nonclinical_source');
  if (
    !snapshot?.['sourceReference'] ||
    snapshot?.['definitionsVersion'] !== protocol.definitionsVersion
  )
    reasons.push('unconfirmed_predictor_definitions');
  if (assessment.bayleyResult?.instrumentVersion !== protocol.instrumentVersion)
    reasons.push('instrument_mismatch');
  if (!result || result.category === 'undetermined') reasons.push('missing_clinical_outcome');
  if (result?.interpretationRule !== protocol.interpretationRule)
    reasons.push('outcome_rule_mismatch');
  if (
    assessment.correctedAgeDays < protocol.minCorrectedAgeDays ||
    assessment.correctedAgeDays > protocol.maxCorrectedAgeDays
  )
    reasons.push('outside_age_window');
  const features = snapshot?.['features'] as Record<string, unknown> | undefined;
  if (
    !features ||
    !['gestationalAgeDays', 'birthWeightGrams', 'apgarOneMinute', 'apgarFiveMinutes'].every(
      (key) => typeof features[key] === 'number' && Number.isFinite(features[key]),
    )
  )
    reasons.push('missing_core_predictors');
  try {
    const index = snapshot?.['predictionDate'];
    const birth = snapshot?.['birthDate'];
    if (
      typeof index !== 'string' ||
      typeof birth !== 'string' ||
      calendarDaysBetween(birth, index) < 0 ||
      calendarDaysBetween(index, assessment.assessmentDate) <= 0
    )
      reasons.push('invalid_prediction_time');
  } catch {
    reasons.push('invalid_prediction_time');
  }
  return reasons;
}
