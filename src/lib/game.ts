import "server-only";

/** Horas del juego: todo cuenta por el día en España. */

const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function parts(d: Date) {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** Día en España (AAAA-MM-DD). */
export const dayKey = (d = new Date()) => parts(d);
