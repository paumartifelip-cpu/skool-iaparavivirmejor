/**
 * El día de la escuela (AAAA-MM-DD) en hora de España, no en UTC: así la racha no «salta»
 * a la 1:00 o las 2:00 de la madrugada. Sirve en el servidor y en el navegador.
 */
export const SCHOOL_TZ = "Europe/Madrid";

export function schoolDay(at: number | Date = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: SCHOOL_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

/** El instante en que empieza el próximo día de la escuela (medianoche en España). */
export function nextSchoolDay(now = Date.now()): number {
  const today = schoolDay(now);
  let lo = now;
  let hi = now + 26 * 36e5; // un día con cambio de hora dura 25
  while (hi - lo > 500) {
    const mid = (lo + hi) / 2;
    if (schoolDay(mid) === today) lo = mid;
    else hi = mid;
  }
  return Math.round(hi / 1000) * 1000;
}
