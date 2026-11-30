import type { ResearchPrediction } from '../patients/discharge-contract';

// Identity verified against the frozen candidate manifest used by the thesis prototype.
export const RESEARCH_CANDIDATE = {
  modelVersion: 'mi_motor_grueso_v001:logistic_regression_sigmoid',
  protocolId: 'nt-discharge-bayley-exploratory-v0.1',
  target: 'gross_motor_abnormal',
  predictionTime: 'neonatal_discharge',
  horizon: 'observed_followup_mixed_ages_not_fixed_24_months',
} as const;

export function matchesResearchCandidate(result: ResearchPrediction): boolean {
  return (
    result.model_version === RESEARCH_CANDIDATE.modelVersion &&
    result.target === RESEARCH_CANDIDATE.target &&
    result.horizon === RESEARCH_CANDIDATE.horizon
  );
}
