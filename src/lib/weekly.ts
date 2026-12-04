import "server-only";
import { db, tx } from "./db";
import { cached } from "./memo";
import { coinBoard, leagueFor, NOT_RANKED, weekWindow, type CoinRow } from "./coins";

/**
 * Lo que pasa cada lunes:
 * - ALUMNO DE LA SEMANA: quien más monedas ganó aprendiendo la semana pasada. Se lleva un premio
 *   y su carta especial (negra y dorada) durante toda la semana.
 * - RECOMPENSAS DE LA SEMANA: todos los que jugaron reciben algo según la liga en la que acabaron.
 */

export const STAR_PRIZE = 150;

/** Las dos semanas: la que acabó (last) y la que está en marcha (now). */
export function weeks() {
  const now = weekWindow();
  const last = weekWindow(new Date(Date.parse(now.since.replace(" ", "T") + "Z") - 864e5));
  return { now, last };
}

/** Los administradores no compiten por ser alumno de la semana. */
function students(rows: CoinRow[]) {
  const admins = new Set((db.prepare("SELECT id FROM users WHERE role = 'admin'").all() as { id: string }[]).map((r) => r.id));
  return rows.filter((r) => !admins.has(r.id));
}

/** Elige al alumno de la semana pasada (una sola vez, aunque entren muchos a la vez). */
export function settleStar() {
  const { now, last } = weeks();
  if (db.prepare("SELECT 1 FROM student_of_week WHERE week = ?").get(last.key)) return;
  const top = students(coinBoard(last.since, 5, now.since))[0];
  if (!top) return;
  tx(() => {
    const ins = db.prepare("INSERT OR IGNORE INTO student_of_week (week, user_id, coins) VALUES (?, ?, ?)").run(last.key, top.id, top.coins);
    if (!ins.changes) return;
    db.prepare("INSERT OR IGNORE INTO coin_ledger (user_id, amount, kind, ref, note, created_at) VALUES (?, ?, 'totw', ?, 'Alumno de la semana', ?)").run(
      top.id,
      STAR_PRIZE,
      last.key,
      now.since,
    );
    db.prepare(
      "INSERT OR IGNORE INTO game_notices (user_id, code, emoji, title, text, href) VALUES (?, ?, '⭐', '¡Eres el alumno de la semana!', ?, '/juego/carta')",
    ).run(top.id, `star:${last.key}`, `Has sido quien más ha aprendido. Te llevas ${STAR_PRIZE} monedas y tu carta especial toda la semana.`);
  });
}

export type Star = { week: string; user_id: string; name: string; avatar: string | null; coins: number };

/** El alumno de la semana (el de la semana pasada, que luce toda esta semana). */
export function lastWeekStar(): Star | null {
  const { last } = weeks();
  return cached(`star:${last.key}`, 60_000, () => {
    const r = db
      .prepare("SELECT s.week, s.user_id, u.name, u.avatar, s.coins FROM student_of_week s JOIN users u ON u.id = s.user_id WHERE s.week = ?")
      .get(last.key) as Star | undefined;
    return r ?? null;
  });
}

/** Quién va primero esta semana (la carrera por ser el próximo alumno de la semana). */
export function starRace(limit = 3) {
  const { now } = weeks();
  return cached(`race:${now.key}:${limit}`, 30_000, () => students(coinBoard(now.since, limit + 3)).slice(0, limit));
}

/** Alumnos de la semana anteriores (los últimos). */
export function pastStars(limit = 8): Star[] {
  return db
    .prepare(
      "SELECT s.week, s.user_id, u.name, u.avatar, s.coins FROM student_of_week s JOIN users u ON u.id = s.user_id ORDER BY s.week DESC LIMIT ?",
    )
    .all(limit) as Star[];
}

// ---------- Recompensas de la semana ----------

export const WEEKLY_REWARDS: Record<string, { coins: number; pack: "normal" | "grande" | null }> = {
  Bronce: { coins: 20, pack: null },
  Plata: { coins: 50, pack: null },
  Oro: { coins: 80, pack: "normal" },
  Diamante: { coins: 120, pack: "grande" },
  Leyenda: { coins: 200, pack: "grande" },
};

/** Monedas ganadas aprendiendo por un alumno en una semana ya cerrada. */
function weekCoins(userId: string, since: string, until: string) {
  return (
    db
      .prepare(
        `SELECT COALESCE(SUM(coins), 0) AS n FROM coin_events WHERE user_id = ? AND coins > 0 AND source NOT IN ${NOT_RANKED} AND at >= ? AND at < ?`,
      )
      .get(userId, since, until) as { n: number }
  ).n;
}

export function weeklyRewardState(userId: string) {
  const { now, last } = weeks();
  const coins = weekCoins(userId, last.since, now.since);
  const league = leagueFor(coins);
  const reward = WEEKLY_REWARDS[league.name] ?? WEEKLY_REWARDS.Bronce;
  const claimed = !!db.prepare("SELECT 1 FROM coin_ledger WHERE user_id = ? AND kind = 'weekly_reward' AND ref = ?").get(userId, last.key);
  return { week: last.key, coins, league, reward, claimed, available: coins > 0 && !claimed, endsAt: now.endsAt };
}
