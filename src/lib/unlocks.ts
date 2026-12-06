import "server-only";
import { db } from "./db";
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

export function unlockState(user: Who): FeatureState[] {
  const admin = user.role === "admin";
  // Se abre con el camino del juego (aprendiendo); el texto de lo que falta, también
  const path = new Map(pathOf(user).map((x) => [x.id, x]));
  const STEP: Record<FeatureId, StepId> = { tirada: "tirada", familias: "familias", piques: "piques", sobres: "tienda", ciudad: "ciudades", pandillas: "pandillas" };
  return FEATURES.map((f) => {
    const st = path.get(STEP[f.id])!;
    const left = st.courses ? "Termina tu primer curso" : `Te ${st.left === 1 ? "falta 1 lección" : `faltan ${st.left} lecciones`}`;
    return { ...f, when: st.need === "Desde el principio" ? f.when : `Con ${st.need.toLowerCase()}`, open: admin || st.state === "open", left };
  });
}

export const isOpen = (user: Who, f: FeatureId) => unlockState(user).find((x) => x.id === f)!.open;

export function requireFeature(user: Who, f: FeatureId) {
  const st = unlockState(user).find((x) => x.id === f)!;
  if (!st.open) throw new UserError(`${st.emoji} ${st.name} se desbloquea ${st.when.toLowerCase()}. ${st.left}.`);
}

// ---------- Avisos (desbloqueos y bienvenida) ----------

const addNotice = db.prepare(
  "INSERT OR IGNORE INTO game_notices (user_id, code, emoji, title, text, href, seen_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
);

/** Apunta un aviso «🔓 ¡Nuevo!» por cada cosa que se acaba de desbloquear. */
export function syncUnlocks(user: Who) {
  // Los juegos de antes están escondidos (La vuelta al mundo tiene sus propias pantallas de «se abre»): ya no avisan.
  if (HIDDEN_OLD_GAMES) return;
  const admin = user.role === "admin";
  for (const f of unlockState(user)) {
    if (!f.open) continue;
    // Al administrador no le saltan (lo tiene todo abierto desde el principio).
    addNotice.run(user.id, `unlock:${f.id}`, "🔓", `¡Nuevo! ${f.name}`, f.news, f.href, admin ? new Date().toISOString() : null);
  }
}

/** Si vuelve tras 3 días o más sin entrar: regalo y un «¡Qué alegría verte!». */
export function welcomeBack(userId: string) {
  const days = db.prepare("SELECT day FROM user_days WHERE user_id = ? ORDER BY day DESC LIMIT 2").all(userId) as { day: string }[];
  const today = new Date().toISOString().slice(0, 10);
  if (days.length < 2 || days[0].day !== today) return;
  const away = Math.round((Date.parse(today) - Date.parse(days[1].day)) / 864e5);
  if (away < WELCOME_DAYS) return;
  const r = db
    .prepare("INSERT OR IGNORE INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'bienvenida', ?, ?)")
    .run(userId, WELCOME_COINS, today, `${away} días fuera`);
  if (!Number(r.changes)) return;
  addNotice.run(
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

export function pendingNotices(userId: string): Notice[] {
  return db
    .prepare(
      // De La vuelta al mundo solo saltan aquí los avisos de defender; los demás se ven en la portada del juego
      `SELECT code, emoji, title, text, href FROM game_notices WHERE user_id = ? AND seen_at IS NULL
         AND (code NOT LIKE 'vm:%' OR code LIKE 'vm:def:%' OR code LIKE 'vm:late:%' OR code LIKE 'vm:sos:%')
       ORDER BY created_at, rowid`,
    )
    .all(userId) as Notice[];
}
