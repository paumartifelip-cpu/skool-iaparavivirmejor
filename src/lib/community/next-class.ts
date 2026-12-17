import type { EventRow } from "@/lib/community/social";

/**
 * La próxima clase, calculada en el servidor con la zona horaria del alumno (la guarda su navegador en la
 * cookie «tz»). Sirve para pintar la tarjeta «Próxima clase» del Calendario sin esperar al JavaScript: hace
 * las mismas cuentas que CalendarView (las clases semanales mantienen su hora local aunque cambie el horario
 * de verano), así que el navegador pinta luego exactamente lo mismo.
 */
export type ClassPreview = { live: boolean; day: string; time: string; title: string };

const WEEK = 7 * 864e5;

/** Año, mes, día, hora y minuto de un instante en una zona horaria. */
function wall(t: number, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(t);
  const n = (k: string) => Number(parts.find((p) => p.type === k)?.value);
  return { y: n("year"), mo: n("month") - 1, d: n("day"), h: n("hour"), mi: n("minute") };
}

/** El instante en que en esa zona horaria es esa fecha y hora. */
function instant(y: number, mo: number, d: number, h: number, mi: number, tz: string) {
  const asUtc = Date.UTC(y, mo, d, h, mi);
  let t = asUtc;
  for (let i = 0; i < 2; i++) {
    const w = wall(t, tz);
    t += asUtc - Date.UTC(w.y, w.mo, w.d, w.h, w.mi);
  }
  return t;
}

export function validTimeZone(tz: string | undefined): string | null {
  if (!tz || tz.length > 64) return null;
  try {
    new Intl.DateTimeFormat("es-ES", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

export function nextClassPreview(events: EventRow[], tz: string, now = Date.now()): ClassPreview | null {
  const to = now + 60 * 864e5;
  let best: { ev: EventRow; start: number; end: number } | null = null;
  for (const ev of events) {
    const first = Date.parse(ev.starts_at);
    if (Number.isNaN(first)) continue;
    const dur = ev.duration_min * 60e3;
    const cands: number[] = [];
    if (ev.recurrence === "weekly") {
      const fw = wall(first, tz);
      let t = first;
      // Una semana antes de lo justo: con el cambio de hora la clase de hoy puede ir una hora más tarde.
      if (t < now - dur) t += (Math.ceil((now - dur - t) / WEEK) - 1) * WEEK;
      for (; t < to && cands.length < 4; t += WEEK) {
        const w = wall(t, tz);
        cands.push(instant(w.y, w.mo, w.d, fw.h, fw.mi, tz));
      }
    } else cands.push(first);
    for (const s of cands) {
      if (s + dur <= now || s >= to) continue;
      if (!best || s < best.start) best = { ev, start: s, end: s + dur };
      break;
    }
  }
  if (!best) return null;
  const day = new Intl.DateTimeFormat("es-ES", { timeZone: tz, weekday: "long", day: "numeric", month: "long" }).format(best.start);
  return {
    live: now >= best.start - 15 * 60e3 && now <= best.end,
    day: day.charAt(0).toUpperCase() + day.slice(1),
    time: new Intl.DateTimeFormat("es-ES", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(best.start),
    title: best.ev.title,
  };
}

/** La próxima clase que aún no ha terminado (las semanales se repiten a la misma hora de España aunque cambie el horario de verano). */
export function nextEvent(rows: { title: string; starts_at: string; duration_min: number; recurrence: string }[], now: number) {
  const hourIn = (t: number) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", hourCycle: "h23" }).format(t));
  let best: { title: string; start: number; end: number } | null = null;
  for (const e of rows) {
    const first = Date.parse(e.starts_at);
    if (Number.isNaN(first)) continue;
    const dur = e.duration_min * 6e4;
    let start = first;
    if (e.recurrence === "weekly" && start + dur <= now) {
      // Empezamos una semana antes de lo justo: con el cambio de hora la clase de hoy puede ir una hora más
      // tarde (antes, en invierno, el aviso «en directo» desaparecía justo al empezar la clase).
      const k = Math.max(0, Math.ceil((now - dur - first + 1) / (7 * 864e5)) - 1);
      for (let i = k; i <= k + 2; i++) {
        start = first + i * 7 * 864e5;
        const diff = hourIn(first) - hourIn(start);
        start += (diff > 12 ? diff - 24 : diff < -12 ? diff + 24 : diff) * 36e5;
        if (start + dur > now) break;
      }
    }
    if (start + dur <= now) continue;
    if (!best || start < best.start) best = { title: e.title, start, end: start + dur };
  }
  return best;
}
