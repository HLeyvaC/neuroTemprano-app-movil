import { RiskInputSnapshot, RiskLevel, RiskProvider, RiskProviderResult } from './risk.types';

/** SIM-1.0: reglas arbitrarias del prototipo; produce categorías, no probabilidades clínicas. */
export class SimulationRiskProvider implements RiskProvider {
  readonly version = 'SIM-1.0';

  estimate(input: RiskInputSnapshot): RiskProviderResult {
    const required = [
      input.gestationalAgeWeeks,
      input.gestationalAgeDays,
      input.birthWeightGrams,
      input.apgarFiveMinutes,
    ];
    if (required.some((value) => value === null || value === undefined)) {
      return { status: 'insufficient_information', level: null, factors: [], usedVariables: input };
    }

    const factors: string[] = [];
    let score = 0;
    if (input.gestationalAgeWeeks! < 32) {
      score += 2;
      factors.push('Edad gestacional menor de 32 semanas');
    }
    if (input.birthWeightGrams! < 1500) {
      score += 2;
      factors.push('Peso al nacer menor de 1500 g');
    }
    if (input.apgarFiveMinutes! < 7) {
      score += 1;
      factors.push('Apgar a los cinco minutos menor de 7');
    }
    for (const flag of input.neonatalFlags) {
      if (flag.value === 'yes') {
        score += 1;
        factors.push(`${flag.name} documentado`);
      }
    }
    const level: RiskLevel = score >= 4 ? 'elevated' : score >= 2 ? 'moderate' : 'low';
    return { status: 'available', level, factors, usedVariables: input };
  }
}
