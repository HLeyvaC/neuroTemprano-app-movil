export type RiskLevel = 'low' | 'moderate' | 'elevated';
export type RiskStatus = 'available' | 'insufficient_information';

export interface RiskInputSnapshot {
  gestationalAgeWeeks: number | null;
  gestationalAgeDays: number | null;
  birthWeightGrams: number | null;
  apgarFiveMinutes: number | null;
  neonatalFlags: { name: string; value: string | null }[];
}

export interface RiskProviderResult {
  status: RiskStatus;
  level: RiskLevel | null;
  factors: string[];
  usedVariables: RiskInputSnapshot;
}

/** Contrato reemplazable del estimador; version identifica las reglas usadas en cada registro. */
export interface RiskProvider {
  readonly version: string;
  estimate(input: RiskInputSnapshot): RiskProviderResult;
}

export const RISK_PROVIDER = Symbol('RISK_PROVIDER');
