import "server-only";
import { cached } from "@/lib/core/memo";
import { db } from "@/lib/core/db";

/**
 * eventos.paumartifelip.com (Pau, 31-12-2026): un solo enlace para cada clase abierta. Sirve para apuntarla en el
 * calendario y para entrar. Los datos no van en el código (el repositorio es público): están en app_meta, «eventos»
 * (se cambian con scripts/eventos.mjs). El enlace de la videollamada sale por /entrar desde el primer día (Pau, 31-12-2026: «para que la gente lo vea claro»).
 */
export const EVENTOS_URL = "https://eventos.paumartifelip.com";
/** La puerta se abre un poco antes y no se cierra de golpe si la clase se alarga. */
const EARLY = 15 * 60e3;
const LATE = 60 * 60e3;

type Guardado = { open: boolean; id: string; title: string; lead: string; points?: string[]; start: string; minutes: number; join?: string; image?: string; replay?: string; /** El nombre de cada sesión cuando una clase se repite: { id: "Segunda sesión" } */ sessions?: Record<string, string> };
/** full: el título con su sesión delante («Sesión 2: …»), para el calendario, la entrada y los mensajes. */
export type Evento = { id: string; title: string; full: string; lead: string; points: string[]; start: number; end: number; opens: number; closes: number; ready: boolean; image?: string; replay?: string; session?: string; sessions: Record<string, string> };

const load = () =>
  cached<Guardado>("eventos", 20_000, async () => {
    const row = (await db.prepare("SELECT value FROM app_meta WHERE key = 'eventos'").get()) as { value: string } | undefined;
    return row ? (JSON.parse(row.value) as Guardado) : (null as never);
  });

const PAISES: [string, string][] = [
  ["México", "America/Mexico_City"], ["Centroamérica", "America/Guatemala"],
  ["Colombia", "America/Bogota"], ["Perú", "America/Lima"], ["Ecuador", "America/Guayaquil"], ["Panamá", "America/Panama"],
  ["Venezuela", "America/Caracas"], ["Bolivia", "America/La_Paz"], ["R. Dominicana", "America/Santo_Domingo"],
  ["Argentina", "America/Argentina/Buenos_Aires"], ["Chile", "America/Santiago"], ["Uruguay", "America/Montevideo"],
  ["España", "Europe/Madrid"],
];
/** La hora de la clase en cada país (Pau, 31-12-2026), juntando los que tienen la misma. Se calcula para ese día: vale en verano y en invierno. */
export function horarios(start: number): { hour: string; places: string }[] {
  const by = new Map<string, string[]>();
  for (const [name, timeZone] of PAISES) {
    const hour = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone }).format(start);
    by.set(hour, [...(by.get(hour) ?? []), name]);
  }
  return [...by].map(([hour, names]) => ({ hour, places: names.join(" · ") }));
}

/** La clase que toca, o null si no hay ninguna publicada. */
export async function evento(): Promise<Evento | null> {
  const e = await load();
  if (!e?.open) return null;
  const start = Date.parse(e.start);
  const end = start + e.minutes * 60e3;
  const session = e.sessions?.[e.id];
  return { id: e.id, title: e.title, full: session ? `${session}: ${e.title}` : e.title, lead: e.lead, points: e.points ?? [], start, end, opens: start - EARLY, closes: end + LATE, ready: !!e.join, image: e.image, replay: e.replay, session, sessions: e.sessions ?? {} };
}

/** El enlace de la videollamada, hasta que la clase termina. */
export async function puerta(): Promise<string | null> {
  const [e, raw] = [await evento(), await load()];
  return e && raw.join && Date.now() <= e.closes ? raw.join : null;
}

/** Cuenta toques en un botón, sin guardar quién ha sido. */
export async function contar(id: string, que: "calendario" | "google" | "entrar") {
  await db.prepare("INSERT INTO app_meta (key, value) VALUES (?, '1') ON CONFLICT (key) DO UPDATE SET value = (app_meta.value::int + 1)::text").run(`eventos_${id}_${que}`);
}
