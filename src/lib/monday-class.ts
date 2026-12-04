// La clase de los lunes: siempre a las 19:00 de España y de 1 h 30 min (se usa en el servidor).

export const MONDAY_CLASS = { hour: 19, minute: 0, durationMin: 90, tz: "Europe/Madrid", title: "Lunes de Skool: clase en directo" };

/** Diferencia (ms) entre la hora de España y UTC en ese momento (+1 h en invierno, +2 h en verano). */
function tzOffset(t: number, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(t));
  const g = (k: string) => Number(parts.find((p) => p.type === k)?.value);
  return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute")) - Math.floor(t / 60000) * 60000;
}

/** El instante (UTC) de una hora de reloj en España, con su cambio de hora. */
function wallTime(y: number, m: number, d: number, h: number, min: number, tz: string) {
  const guess = Date.UTC(y, m, d, h, min);
  return guess - tzOffset(guess - tzOffset(guess, tz), tz);
}

/** El próximo lunes a las 19:00 de España que aún no ha empezado (si hoy es lunes y no son las 19:00, hoy). */
export function nextMondayClass(now = Date.now()): Date {
  const { hour, minute, tz } = MONDAY_CLASS;
  const today = new Date(now + tzOffset(now, tz)); // fecha de hoy en España (leída en UTC)
  for (let k = 0; k <= 7; k++) {
    const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + k));
    if (day.getUTCDay() !== 1) continue;
    const start = wallTime(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, minute, tz);
    if (start > now) return new Date(start);
  }
  // Nunca llega aquí (en 8 días siempre hay un lunes futuro), pero por si acaso: dentro de una semana
  return new Date(now + 7 * 864e5);
}
