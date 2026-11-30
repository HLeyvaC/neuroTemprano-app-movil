import { assertAssessmentDate, calculateAges, calendarDaysBetween } from './age-calculation';

describe('calendar age calculation', () => {
  it('calculates chronological and corrected ages in whole days', () => {
    const result = calculateAges('2026-01-01', 32, 0, '2026-03-26');
    expect(result.chronological.days).toBe(84);
    expect(result.corrected.days).toBe(28);
  });

  it('keeps corrected age negative before term', () => {
    expect(calculateAges('2026-01-01', 32, 0, '2026-01-16').corrected).toEqual({
      days: -41,
      weeks: -5,
      remainingDays: -6,
      beforeTerm: true,
    });
  });

  it('counts leap-day calendar differences without local time', () => {
    expect(calendarDaysBetween('2024-02-28', '2024-03-01')).toBe(2);
  });

  it('rejects assessments before birth and in the future', () => {
    expect(() => assertAssessmentDate('2026-01-10', '2026-01-09')).toThrow();
    expect(() => assertAssessmentDate('2026-01-10', '2999-01-01')).toThrow();
    expect(() => assertAssessmentDate('2026-01-10', '2026-02-30')).toThrow();
  });
});
