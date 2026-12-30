import "server-only";
import { cached } from "@/lib/core/memo";
import { db } from "@/lib/core/db";

/**
 * eventos.paumartifelip.com (Pau, 31-12-2026): un solo enlace para cada clase abierta. Antes de la hora sirve para apuntarla en el
 * calendario; a la hora, para entrar. Los datos no van en el código (el repositorio es público): están en app_meta, «eventos»
 * (se cambian con scripts/eventos.mjs). El enlace de la videollamada solo sale por /entrar, y solo a su hora.
 */
export const EVENTOS_URL = "https://eventos.paumartifelip.com";
/** La puerta se abre un poco antes y no se cierra de golpe si la clase se alarga. */
const EARLY = 15 * 60e3;
const LATE = 60 * 60e3;

type Guardado = { open: boolean; id: string; title: string; lead: string; points?: string[]; start: string; minutes: number; join?: string; form?: string; replay?: string };
export type Evento = { id: string; title: string; lead: string; points: string[]; start: number; end: number; opens: number; closes: number; ready: boolean; form?: string; replay?: string };

const load = () =>
  cached<Guardado>("eventos", 20_000, async () => {
    const row = (await db.prepare("SELECT value FROM app_meta WHERE key = 'eventos'").get()) as { value: string } | undefined;
    return row ? (JSON.parse(row.value) as Guardado) : (null as never);
  });

/** La clase que toca, o null si no hay ninguna publicada. */
export async function evento(): Promise<Evento | null> {
  const e = await load();
  if (!e?.open) return null;
  const start = Date.parse(e.start);
  const end = start + e.minutes * 60e3;
  return { id: e.id, title: e.title, lead: e.lead, points: e.points ?? [], start, end, opens: start - EARLY, closes: end + LATE, ready: !!e.join, form: e.form, replay: e.replay };
}

/** El enlace de la videollamada, solo mientras la puerta está abierta. */
export async function puerta(): Promise<string | null> {
  const [e, raw] = [await evento(), await load()];
  const now = Date.now();
  return e && raw.join && now >= e.opens && now <= e.closes ? raw.join : null;
}

/** Cuenta toques en un botón, sin guardar quién ha sido. */
export async function contar(id: string, que: "calendario" | "google" | "entrar") {
  await db.prepare("INSERT INTO app_meta (key, value) VALUES (?, '1') ON CONFLICT (key) DO UPDATE SET value = (app_meta.value::int + 1)::text").run(`eventos_${id}_${que}`);
}
