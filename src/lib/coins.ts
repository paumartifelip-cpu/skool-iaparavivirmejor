import "server-only";
import { db } from "./db";
import { schoolDay } from "./today";
import { weekKey } from "./quests";

/** Monedas que llegan por el juego y no cuentan para la liga ni las clasificaciones (sí para el nivel). */
export const NOT_RANKED = "('league', 'pique', 'season', 'season_final', 'pandilla', 'bienvenida', 'sbc', 'weekly_reward', 'totw', 'division', 'once', 'equipo', 'mundo')";

/**
 * Monedas: lo único que se gana en la escuela (antes había XP; ahora es lo mismo).
 * - Lo GANADO en total (vista `xp_events`) da el nivel y la clasificación, y nunca baja.
 * - El MONEDERO (vista `coin_events`) es lo ganado menos lo gastado en la tienda.
 */

export const EARN = [
  { emoji: "📘", text: "Completar una lección", coins: "2" },
  { emoji: "✨", text: "Lección dorada (1 de cada 20)", coins: "5" },
  { emoji: "✅", text: "Aprobar un test (pleno: el doble)", coins: "3–6" },
  { emoji: "👍", text: "Cada «me gusta» que recibes", coins: "1" },
  { emoji: "🎴", text: "Terminar un curso y ganar su personaje", coins: "10" },
  { emoji: "🌈", text: "Personaje Oro (todos sus tests aprobados)", coins: "15" },
  { emoji: "🎁", text: "Cofre de las misiones del día", coins: "5–40" },
  { emoji: "🏁", text: "Misión de la semana", coins: "30" },
  { emoji: "🏅", text: "Logros", coins: "5–200" },
];

const LABEL: Record<string, string> = {
  lesson: "Lección completada",
  like: "«Me gusta» recibido",
  card: "Personaje conseguido",
  curso: "Premio por terminar un curso",
  holo: "Personaje Oro por los tests",
  quiz: "Test aprobado",
  achievement: "Logro",
  reward: "Cofre o lección dorada",
  free_chest: "Cofre gratis",
  objetivo: "Premio de los Primeros pasos",
  league: "Premio de liga",
  buy_rescue: "Tienda: rescate de racha",
  buy_pack: "Tienda: sobre de personajes",
  upgrade: "Subir un personaje de nivel",
  mint: "Lo que han producido tus personajes",
  tirada: "La tirada de la escuela",
  consuelo: "Premio de consuelo de la tirada",
  reroll: "Casino: tirada repetida",
  season: "Pase de temporada",
  season_final: "Premio de final de temporada",
  build: "Edificio de tu ciudad",
  pandilla: "Premio de pandilla",
  bienvenida: "Regalo de bienvenida",
  pique: "Pique",
  pique_cost: "Carta de pique",
  market: "Mercado",
  sbc: "Puzle",
  weekly_reward: "Recompensas de la semana",
  totw: "Alumno de la semana",
  division: "Ascenso de división",
  aporte: "Aporte al tesoro de tu pandilla",
  once: "Mi Once: partido",
  equipo: "Tu Equipo: competición",
  mundo: "La vuelta al mundo",
  mundo_tienda: "Tienda de la vuelta al mundo",
};

/** Hora del servidor al pintar la página (para que los contadores coincidan con el navegador). */
export const serverTime = () => Date.now();

const sum = async (sql: string, ...p: (string | number)[]) => (await db.prepare(sql).get(...p) as { n: number }).n;

export async function balanceOf(userId: string): Promise<number> {
  return sum("SELECT COALESCE(SUM(coins), 0) AS n FROM coin_events WHERE user_id = ?", userId);
}

export async function earnedOf(userId: string): Promise<number> {
  return sum("SELECT COALESCE(SUM(xp), 0) AS n FROM xp_events WHERE user_id = ?", userId);
}

export type CoinMove = { coins: number; at: string; label: string };
export async function historyOf(userId: string, limit = 15): Promise<CoinMove[]> {
  const rows = await db
      .prepare("SELECT coins, at, source FROM coin_events WHERE user_id = ? AND coins <> 0 ORDER BY at DESC LIMIT ?")
      .all(userId, limit) as { coins: number; at: string; source: string }[];
  return rows.map((r) => ({ coins: r.coins, at: r.at, label: LABEL[r.source] ?? r.source }));
}

// ---------- Cofre gratis (cada 4 horas, como en los juegos de cartas) ----------

export const CHEST_HOURS = 4;
/** Probabilidades a la vista: nada de sorpresas escondidas. */
export const CHEST_ODDS = [
  { name: "Cofre de madera", emoji: "🪵", pct: 70, min: 3, max: 6 },
  { name: "Cofre de plata", emoji: "🥈", pct: 22, min: 8, max: 14 },
  { name: "Cofre de oro", emoji: "🥇", pct: 7, min: 20, max: 30 },
  { name: "Cofre legendario", emoji: "💎", pct: 1, min: 60, max: 60 },
];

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

// ---------- Liga semanal ----------

const sqlDate = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");

/** Inicio de la semana (lunes, UTC) y cuánto falta para que se reinicie la liga. */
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
