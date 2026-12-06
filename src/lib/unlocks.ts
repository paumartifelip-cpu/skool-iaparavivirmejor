import "server-only";
import { db } from "./db";
import { schoolDay } from "./today";
import { UserError } from "./errors";
import { FEATURES, WELCOME_COINS, WELCOME_DAYS, type FeatureId } from "./game-rules";
import { pathOf, type StepId } from "./game-path";

/**
 * Desbloquear poco a poco: el juego no se enseña entero el primer día.
 * Cada cosa nueva llega cuando ya dominas la anterior, con su celebración («🔓 ¡Nuevo!»).
 * El administrador lo ve todo abierto (para poder probarlo).
 */

type Who = { id: string; role: string };
export type FeatureState = { id: FeatureId; emoji: string; name: string; when: string; news: string; open: boolean; left: string; href: string };

export async function unlockState(user: Who): Promise<FeatureState[]> {
  const admin = user.role === "admin";
  // Se abre con los Primeros pasos (objetivos en orden)
  const path = new Map((await pathOf(user)).map((x) => [x.id, x]));
  const STEP: Record<FeatureId, StepId> = { ciudad: "ciudades" };
  return FEATURES.map((f) => {
    const st = path.get(STEP[f.id])!;
    const left = st.goal ? `Objetivo: ${st.goal.goal.toLowerCase()}` : "";
    return { ...f, when: st.goal ? `con el paso ${st.goalIndex + 1} de los Primeros pasos` : f.when, open: admin || st.state === "open", left };
  });
}

export const isOpen = async (user: Who, f: FeatureId) => (await unlockState(user)).find((x) => x.id === f)!.open;

export async function requireFeature(user: Who, f: FeatureId) {
  const st = (await unlockState(user)).find((x) => x.id === f)!;
  if (!st.open) throw new UserError(`${st.emoji} ${st.name} se desbloquea ${st.when.toLowerCase()}. ${st.left}.`);
}

// ---------- Avisos (desbloqueos y bienvenida) ----------

const addNotice = db.prepare(
  "INSERT INTO game_notices (user_id, code, emoji, title, text, href, seen_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
);

/** Apunta un aviso «🔓 ¡Nuevo!» por cada cosa que se acaba de desbloquear. */
export async function syncUnlocks(user: Who) {
  // Los juegos de antes están escondidos (La vuelta al mundo tiene sus propias pantallas de «se abre»): ya no avisan.
  if (HIDDEN_OLD_GAMES) return;
  const admin = user.role === "admin";
  for (const f of await unlockState(user)) {
    if (!f.open) continue;
    // Al administrador no le saltan (lo tiene todo abierto desde el principio).
    await addNotice.run(user.id, `unlock:${f.id}`, "🔓", `¡Nuevo! ${f.name}`, f.news, f.href, admin ? new Date().toISOString() : null);
  }
}

/** Si vuelve tras 3 días o más sin entrar: regalo y un «¡Qué alegría verte!». */
export async function welcomeBack(userId: string) {
  const days = await db.prepare("SELECT day FROM user_days WHERE user_id = ? ORDER BY day DESC LIMIT 2").all(userId) as { day: string }[];
  const today = schoolDay();
  if (days.length < 2 || days[0].day !== today) return;
  const away = Math.round((Date.parse(today) - Date.parse(days[1].day)) / 864e5);
  if (away < WELCOME_DAYS) return;
  const r = await db
      .prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'bienvenida', ?, ?) ON CONFLICT DO NOTHING")
      .run(userId, WELCOME_COINS, today, `${away} días fuera`);
  if (!Number(r.changes)) return;
  await addNotice.run(
        userId,
        `bienvenida:${today}`,
        "👋",
        "¡Qué alegría verte de vuelta!",
        `Te regalamos ${WELCOME_COINS} monedas. Tu equipo te espera en el mapa.`,
        "/juego",
        null,
      );
}

const HIDDEN_OLD_GAMES = false;

export type Notice = { code: string; emoji: string; title: string; text: string; href: string | null };

export async function pendingNotices(userId: string): Promise<Notice[]> {
  return await db
      .prepare(
        // De La vuelta al mundo solo saltan aquí los avisos de defender; los demás se ven en la portada del juego
        `SELECT code, emoji, title, text, href FROM game_notices WHERE user_id = ? AND seen_at IS NULL
         AND (code NOT LIKE 'vm:%' OR code LIKE 'vm:def:%' OR code LIKE 'vm:late:%' OR code LIKE 'vm:sos:%')
       ORDER BY created_at, code`,
      )
      .all(userId) as Notice[];
}
