export interface AgeBreakdown {
  days: number;
  weeks: number;
  remainingDays: number;
  beforeTerm: boolean;
}

/** Interpreta YYYY-MM-DD en UTC y rechaza fechas que JavaScript normalizaría, como el 30 de febrero. */
function parseClinicalDate(value: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error('Fecha clínica inválida. Usa YYYY-MM-DD.');
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  )
    throw new Error('Fecha clínica inválida.');
  return timestamp;
}

/** Diferencia de días de calendario sin desplazamientos por zona horaria u horario de verano. */
export function calendarDaysBetween(startDate: string, endDate: string): number {
  return Math.round((parseClinicalDate(endDate) - parseClinicalDate(startDate)) / 86_400_000);
}

export function breakDownAge(days: number): AgeBreakdown {
  const weeks = Math.floor(Math.abs(days) / 7);
  return {
    days,
    weeks: days < 0 && weeks > 0 ? -weeks : weeks,
    remainingDays: days % 7 || 0,
    beforeTerm: days < 0,
  };
}

/**
 * Calcula edad cronológica y corregida tomando 40 semanas (280 días) como término.
 * Antes del término conserva el signo tanto en el total como en el desglose.
 */
export function calculateAges(
  birthDate: string,
  gestationalWeeks: number,
  gestationalDays: number,
  referenceDate: string,
): { chronological: AgeBreakdown; corrected: AgeBreakdown } {
  const chronologicalDays = calendarDaysBetween(birthDate, referenceDate);
  const correctionDays = 280 - (gestationalWeeks * 7 + gestationalDays);
  return {
    chronological: breakDownAge(chronologicalDays),
    corrected: breakDownAge(chronologicalDays - correctionDays),
  };
}

/** Rechaza valoraciones anteriores al nacimiento o posteriores al día actual en UTC. */
export function assertAssessmentDate(birthDate: string, assessmentDate: string): void {
  if (calendarDaysBetween(birthDate, assessmentDate) < 0)
    throw new Error('La valoración no puede ser anterior al nacimiento.');
  const today = new Date().toISOString().slice(0, 10);
  if (assessmentDate > today) throw new Error('La valoración no puede ser futura.');
}
