import { whatsappLink } from "@/lib/community/whatsapp";

/**
 * «Compartir por WhatsApp» de una clase en directo.
 * El mensaje lleva: el título, el día y la hora de España, de qué vamos a hablar (lo escribe Pau), el enlace a la
 * página pública de la clase (WhatsApp enseña su foto y ahí cada uno ve la hora de su país), el enlace de Zoom
 * y cómo apuntarse a la escuela. Sin emojis: al pasar a WhatsApp a veces salen rotos (ver whatsapp.ts).
 */
export type ShareableClass = { id: string; title: string; topic: string | null; link: string | null; duration_min: number; recurrence: string };

const SPAIN = "Europe/Madrid";

/** «Lunes 21 de diciembre» en hora de España. */
export function spainDay(t: number): string {
  const d = new Intl.DateTimeFormat("es-ES", { timeZone: SPAIN, weekday: "long", day: "numeric", month: "long" }).format(t);
  return (d.charAt(0).toUpperCase() + d.slice(1)).replace(/^(\p{L}+), /u, "$1 ");
}

/** «19:00» en hora de España. */
export function spainTime(t: number): string {
  return new Intl.DateTimeFormat("es-ES", { timeZone: SPAIN, hour: "2-digit", minute: "2-digit" }).format(t);
}

/** La página pública de esa clase (con la fecha exacta, para las que se repiten cada semana). */
export function classPageUrl(site: string, id: string, start: number): string {
  return `${site.replace(/\/$/, "")}/directo/${encodeURIComponent(id)}?d=${start}`;
}

/** `blankTopic`: deja la línea «De qué vamos a hablar:» aunque esté vacía (para que Pau la rellene en el propio mensaje). */
export function liveShareText(ev: ShareableClass, start: number, site: string, topic = ev.topic, blankTopic = false): string {
  const end = start + ev.duration_min * 60e3;
  const lines = [
    `Clase en directo: *${ev.title}*`,
    `${spainDay(start)}, de ${spainTime(start)} a ${spainTime(end)} (hora de España)${ev.recurrence === "weekly" ? ". Cada semana" : ""}`,
  ];
  const t = topic?.trim();
  if (t || blankTopic) lines.push("", `De qué vamos a hablar: ${t ?? ""}`);
  lines.push("", "La hora en tu país y toda la información:", classPageUrl(site, ev.id, start));
  if (ev.link) lines.push("", "Entrar en la clase (Zoom):", ev.link);
  lines.push("", `¿Aún no estás en la escuela IA para Vivir Mejor? Apúntate aquí: ${site.replace(/\/$/, "")}/unete`);
  return lines.join("\n");
}

export function liveShareWhatsapp(ev: ShareableClass, start: number, site: string, topic?: string | null): string {
  return whatsappLink(liveShareText(ev, start, site, topic === undefined ? ev.topic : topic));
}

/** Lo que Pau ha escrito en la línea «De qué vamos a hablar:» del mensaje (para guardarlo para los alumnos). */
export function topicFromText(text: string): string {
  return /^De qu[eé] vamos a hablar:[ \t]*(.*)$/im.exec(text)?.[1].trim() ?? "";
}

const WEEK = 7 * 864e5;

/** La hora de España de un instante (0-23). */
function spainHour(t: number) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: SPAIN, hour: "2-digit", hourCycle: "h23" }).format(t));
}

/**
 * Qué día es la clase de la página pública. Las que se repiten cada semana llevan la fecha en el enlace (?d=…):
 * se acepta si cae en una de sus semanas (con una hora de margen por el cambio de horario) y se usa esa
 * semana a la misma hora de España. Si no hay fecha o no cuadra, la próxima que aún no ha terminado.
 */
export function resolveClassStart(ev: { starts_at: string; duration_min: number; recurrence: string }, d: number | null, now: number): number {
  const first = Date.parse(ev.starts_at);
  if (Number.isNaN(first) || ev.recurrence !== "weekly") return first;
  const atWeek = (k: number) => {
    const s = first + k * WEEK;
    const diff = spainHour(first) - spainHour(s);
    return s + (diff > 12 ? diff - 24 : diff < -12 ? diff + 24 : diff) * 36e5;
  };
  if (d !== null && Number.isFinite(d) && d >= first - 36e5) {
    const k = Math.round((d - first) / WEEK);
    const s = atWeek(k);
    if (Math.abs(s - d) <= 36e5) return s;
  }
  const dur = ev.duration_min * 6e4;
  let k = Math.max(0, Math.ceil((now - dur - first) / WEEK) - 1);
  while (atWeek(k) + dur <= now) k++;
  return atWeek(k);
}
