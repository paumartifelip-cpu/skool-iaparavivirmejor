import "server-only";
import { db } from "./db";
import { UserError } from "./errors";
import { FEATURES, WELCOME_COINS, WELCOME_DAYS, type FeatureId } from "./game-rules";
import { LEVEL_POINTS, levelFor } from "./levels";
import { pointsOf } from "./social";

/**
 * Desbloquear poco a poco: el juego no se enseña entero el primer día.
 * Cada cosa nueva llega cuando ya dominas la anterior, con su celebración («🔓 ¡Nuevo!»).
 * El administrador lo ve todo abierto (para poder probarlo).
 */

type Who = { id: string; role: string };
export type FeatureState = { id: FeatureId; emoji: string; name: string; when: string; news: string; open: boolean; left: string; href: string };

const n = (sql: string, ...p: string[]) => (db.prepare(sql).get(...p) as { n: number }).n;

function daysIn(userId: string) {
  const r = db.prepare("SELECT created_at FROM users WHERE id = ?").get(userId) as { created_at: string } | undefined;
  return r ? Math.floor((Date.now() - Date.parse(r.created_at.replace(" ", "T") + "Z")) / 864e5) : 0;
}

const plural = (x: number, one: string, many: string) => `${x} ${x === 1 ? one : many}`;

export function unlockState(user: Who): FeatureState[] {
  const id = user.id;
  const admin = user.role === "admin";
  const cards = n("SELECT COUNT(*) AS n FROM user_cards u JOIN cards k ON k.id = u.card_id WHERE u.user_id = ? AND k.active = 1", id);
  const bestFamily = n(
    `SELECT COALESCE(MAX(c), 0) AS n FROM (SELECT COUNT(*) AS c FROM user_cards u JOIN cards k ON k.id = u.card_id
       JOIN courses co ON co.id = k.course_id WHERE u.user_id = ? AND co.shelf IS NOT NULL AND co.shelf <> '' GROUP BY co.shelf)`,
    id,
  );
  const points = pointsOf(id);
  const level = levelFor(points);
  const days = daysIn(id);
  const usedPacks = n("SELECT COUNT(*) AS n FROM coin_ledger WHERE user_id = ? AND kind IN ('buy_pack', 'upgrade')", id) > 0;
  const inGang = n("SELECT COUNT(*) AS n FROM gang_members WHERE user_id = ?", id) > 0;
  const toLevel = (l: number) => `Te faltan ${LEVEL_POINTS[l - 1] - points} monedas ganadas para el nivel ${l}`;

  const rules: Record<FeatureId, [boolean, string]> = {
    tirada: [cards >= 1, "Termina tu primer curso para conseguir tu primer cromo"],
    familias: [bestFamily >= 2, bestFamily === 1 ? "Te falta 1 cromo más de la misma familia" : "Consigue 2 cromos de la misma familia"],
    piques: [level >= 3, toLevel(3)],
    sobres: [days >= 7 || usedPacks, `Llega en ${plural(7 - days, "día", "días")}`],
    ciudad: [
      !!db.prepare("SELECT 1 FROM vm_countries c JOIN vm_members m ON m.team = c.team WHERE m.user_id = ? LIMIT 1").get(user.id),
      "Cuando tu equipo conquiste su primer país",
    ],
    pandillas: [days >= 30 || inGang, `Llega en ${plural(30 - days, "día", "días")}`],
  };
  return FEATURES.map((f) => ({ ...f, open: admin || rules[f.id][0], left: rules[f.id][1] }));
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
