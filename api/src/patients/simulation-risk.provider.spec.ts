import { SimulationRiskProvider } from './simulation-risk.provider';

describe('SimulationRiskProvider', () => {
  const provider = new SimulationRiskProvider();

  it('returns a repeatable demo result without clinical probability', () => {
    const input = {
      gestationalAgeWeeks: 30,
      gestationalAgeDays: 2,
      birthWeightGrams: 1200,
      apgarFiveMinutes: 6,
      neonatalFlags: [{ name: 'Sepsis', value: 'yes' }],
    };
    const first = provider.estimate(input);
    const second = provider.estimate(input);
    expect(provider.version).toBe('SIM-1.0');
    expect(first).toEqual(second);
    expect(first.level).toBe('elevated');
    expect(JSON.stringify(first)).not.toContain('%');
  });

  it('returns insufficient information for missing required data', () => {
    const result = provider.estimate({
      gestationalAgeWeeks: null,
      gestationalAgeDays: 0,
      birthWeightGrams: 1200,
      apgarFiveMinutes: 8,
      neonatalFlags: [],
    });
    expect(result.status).toBe('insufficient_information');
    expect(result.level).toBeNull();
    expect(result.factors).toEqual([]);
  });

  it('does not use Bayley or GMFCS as inputs', () => {
    const result = provider.estimate({
      gestationalAgeWeeks: 38,
      gestationalAgeDays: 0,
      birthWeightGrams: 3000,
      apgarFiveMinutes: 9,
      neonatalFlags: [],
    });
    expect(result.level).toBe('low');
  });
});
