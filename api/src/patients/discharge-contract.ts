import { BadRequestException } from '@nestjs/common';
import type { Patient } from './entities/patient.entity';

export const DISCHARGE_SCHEMA = 'nt-discharge-v0.1';
export interface DischargeFeatures {
  gestational_age_weeks: number | null;
  birth_weight_g: number | null;
  apgar_5min: number | null;
  sex: 'male' | 'female' | null;
  hospitalization_days: number | null;
  oxygen_days: number | null;
}
export function dischargeFeatures(p: Patient): DischargeFeatures {
  if (
    (p.gestationalAgeWeeks != null && !Number.isInteger(p.gestationalAgeWeeks)) ||
    (p.gestationalAgeDays != null &&
      (!Number.isInteger(p.gestationalAgeDays) ||
        p.gestationalAgeDays < 0 ||
        p.gestationalAgeDays > 6))
  )
    throw new BadRequestException(
      'Conserva semanas enteras y días de 0 a 6; no interpretes decimales como días.',
    );
  const features: DischargeFeatures = {
    gestational_age_weeks:
      p.gestationalAgeWeeks == null || p.gestationalAgeDays == null
        ? null
        : p.gestationalAgeWeeks + p.gestationalAgeDays / 7,
    birth_weight_g: p.birthWeightGrams ?? null,
    apgar_5min: p.apgarFiveMinutes ?? null,
    sex: p.registeredSex === 'male' || p.registeredSex === 'female' ? p.registeredSex : null,
    hospitalization_days: p.hospitalStayDays ?? null,
    oxygen_days: p.clinicalProfile?.oxygenDurationDays ?? null,
  };
  assertFeatures(features);
  return features;
}
export function assertFeatures(f: DischargeFeatures): void {
  if (f.apgar_5min !== null && !Number.isInteger(f.apgar_5min))
    throw new BadRequestException('apgar_5min debe ser entero o null.');
  for (const [key, min, max, exclusiveMin, exclusiveMax] of [
    ['gestational_age_weeks', 20, 37, false, true],
    ['birth_weight_g', 0, 7000, true, false],
    ['apgar_5min', 0, 10, false, false],
    ['hospitalization_days', 0, 365, false, false],
    ['oxygen_days', 0, 365, false, false],
  ] as const) {
    const value = f[key];
    if (
      value !== null &&
      (typeof value !== 'number' ||
        !Number.isFinite(value) ||
        (exclusiveMin ? value <= min : value < min) ||
        (exclusiveMax ? value >= max : value > max))
    )
      throw new BadRequestException(`Predictor fuera del contrato: ${key}.`);
  }
}
export interface ResearchPrediction {
  schema_version: typeof DISCHARGE_SCHEMA;
  model_version: string;
  target: 'gross_motor_abnormal' | 'fine_motor_abnormal';
  horizon: string;
  research_score: number;
  clinical_risk_percent: null;
  clinical_approval: false;
  status: 'research_candidate';
  missing_predictors: string[];
  warnings: string[];
}
export function isResearchPrediction(value: unknown): value is ResearchPrediction {
  if (!value || typeof value !== 'object') return false;
  const r = value as Record<string, unknown>;
  const allowed = [
    'schema_version',
    'model_version',
    'target',
    'horizon',
    'research_score',
    'clinical_risk_percent',
    'clinical_approval',
    'status',
    'missing_predictors',
    'warnings',
  ];
  if (Object.keys(r).some((key) => !allowed.includes(key))) return false;
  const strings = (v: unknown): v is string[] =>
    Array.isArray(v) && v.every((x) => typeof x === 'string');
  return (
    r.schema_version === DISCHARGE_SCHEMA &&
    r.status === 'research_candidate' &&
    typeof r.model_version === 'string' &&
    r.model_version.length > 0 &&
    ['gross_motor_abnormal', 'fine_motor_abnormal'].includes(String(r.target)) &&
    typeof r.horizon === 'string' &&
    typeof r.research_score === 'number' &&
    Number.isFinite(r.research_score) &&
    r.research_score >= 0 &&
    r.research_score <= 1 &&
    r.clinical_risk_percent === null &&
    r.clinical_approval === false &&
    strings(r.warnings) &&
    strings(r.missing_predictors)
  );
}
