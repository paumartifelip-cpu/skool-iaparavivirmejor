import "server-only";
import { db } from "@/lib/core/db";
import { schoolDay } from "@/lib/core/today";
import { weekKey } from "@/lib/rewards/quests";

/** Monedas que llegan por el juego y no cuentan para las clasificaciones (sí para el nivel). */
export const NOT_RANKED = "('pasaporte', 'league', 'pique', 'season', 'season_final', 'pandilla', 'bienvenida', 'sbc', 'weekly_reward', 'totw', 'division', 'once', 'equipo', 'mundo', 'templo')";

/** Hora del servidor al pintar la página (para que los contadores coincidan con el navegador). */
export const serverTime = () => Date.now();

const sum = async (sql: string, ...p: (string | number)[]) => (await db.prepare(sql).get(...p) as { n: number }).n;

export async function balanceOf(userId: string): Promise<number> {
  return sum("SELECT COALESCE(SUM(coins), 0) AS n FROM coin_events WHERE user_id = ?", userId);
}

// ---------- Cofre gratis (cada 8 horas) ----------

export const CHEST_HOURS = 8;
/**
 * El cofre gratis, cada CHEST_HOURS horas: un premio pequeño que te da una razón para volver.
 * Casi nunca trae personajes (para eso están las semanas activas, los huevos y la tienda): trae cosas para jugar hoy.
 */
export const CHEST_PRIZES = [
  { kind: "monedas", name: "Monedas", emoji: "🪙", pct: 65, min: 3, max: 8, hint: "De 3 a 8 monedas" },
  { kind: "ataque", name: "Un ataque extra hoy", emoji: "⚔️", pct: 25, min: 0, max: 0, hint: "Un ataque más en el mapa, solo para hoy" },
  { kind: "protector", name: "Un protector de racha", emoji: "🛡️", pct: 6, min: 0, max: 0, hint: "Salva tu racha un día que fallas (si ya tienes los que caben, 15 monedas)" },
  { kind: "sobre", name: "Un sobre", emoji: "🎁", pct: 4, min: 0, max: 0, hint: "Trae un personaje: lo abres en la Tienda" },
] as const;
export type ChestPrize = (typeof CHEST_PRIZES)[number]["kind"];

/** Cuándo se puede abrir el siguiente cofre gratis (ISO). Si ya se puede, devuelve null. */
export const chestHours = () => CHEST_HOURS;

export async function chestReadyAt(userId: string): Promise<string | null> {
  const last = await db
      .prepare("SELECT created_at FROM coin_ledger WHERE user_id = ? AND kind = 'free_chest' ORDER BY created_at DESC LIMIT 1")
      .get(userId) as { created_at: string } | undefined;
  if (!last) return null;
  const next = Date.parse(last.created_at.replace(" ", "T") + "Z") + chestHours() * 36e5;
  return next > Date.now() ? new Date(next).toISOString() : null;
}

// ---------- La semana (de lunes a lunes) ----------

const sqlDate = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");

/** Inicio de la semana (lunes, UTC) y cuánto falta para que empiece la siguiente. */
export function weekWindow(d = new Date()) {
  const { key, monday } = weekKey(d);
  const end = monday.getTime() + 7 * 864e5;
  return { key, since: sqlDate(monday), endsAt: new Date(end).toISOString() };
}

// Unas 15 lecciones: que recuperar la racha esté al alcance (antes 100).
export const RESCUE_PRICE = 30;

const day = (t: number) => new Date(t).toISOString().slice(0, 10);

/**
 * Rescate de racha: si te saltaste UN día (ayer o el anterior), lo rellena y la racha vuelve a estar entera.
 * Devuelve el día que rellenaría y la racha que recuperas, o null si no hace falta.
 */
export async function rescueOffer(userId: string): Promise<{ day: string; streak: number } | null> {
  const days = (await db.prepare("SELECT day FROM user_days WHERE user_id = ? ORDER BY day DESC LIMIT 400").all(userId) as { day: string }[]).map(
    (r) => r.day,
  );
  if (days.length < 2) return null;
  const today = Date.parse(schoolDay());
  const d0 = Date.parse(days[0]);
  const gap = (d0 - Date.parse(days[1])) / 864e5;
  // El último día activo es hoy o ayer, y justo antes hay un único día vacío
  if (today - d0 > 864e5 || gap !== 2) return null;
  const missing = day(d0 - 864e5);
  const filled = [days[0], missing, ...days.slice(1)];
  let streak = 1;
  for (let i = 1; i < filled.length && Date.parse(filled[i - 1]) - Date.parse(filled[i]) === 864e5; i++) streak++;
  // Antes del hueco tenía que haber al menos 2 días seguidos: si no, no hay racha que salvar
  if (streak - 2 < 2) return null;
  return { day: missing, streak };
}
