import "server-only";
import { NOT_RANKED, weekWindow } from "./coins";
import { db } from "./db";
import { GANG_WEEK_PRIZE, gangGoal } from "./game-rules";

/**
 * Pandillas: equipos de 2 a 10. Reto semanal entre todos («X lecciones») con sobre para cada uno,
 * y liga semanal de pandilla contra pandilla (por media de monedas ganadas por miembro).
 */

export type GangMember = { id: string; name: string; avatar: string | null; lessons: number; coins: number };
export type Gang = {
  id: string;
  name: string;
  emoji: string;
  owner_id: string;
  members: GangMember[];
  lessons: number;
  goal: number;
  score: number; // media de monedas ganadas esta semana por miembro
};

function membersOf(gangId: string, since: string, until?: string): GangMember[] {
  const end = until ? "AND at < ?" : "";
  const endP = until ? "AND p.completed_at < ?" : "";
  const params = until ? [since, until, since, until, gangId] : [since, since, gangId];
  return db
    .prepare(
      `SELECT u.id, u.name, u.avatar,
         (SELECT COUNT(*) FROM lesson_progress p WHERE p.user_id = u.id AND p.completed_at >= ? ${endP}) AS lessons,
         (SELECT COALESCE(SUM(coins), 0) FROM coin_events e WHERE e.user_id = u.id AND e.coins > 0 AND e.source NOT IN ${NOT_RANKED} AND e.at >= ? ${end}) AS coins
       FROM gang_members m JOIN users u ON u.id = m.user_id WHERE m.gang_id = ? ORDER BY m.joined_at`,
    )
    .all(...params) as GangMember[];
}

function build(row: { id: string; name: string; emoji: string; owner_id: string }, since: string, until?: string): Gang {
  const members = membersOf(row.id, since, until);
  const lessons = members.reduce((n, m) => n + m.lessons, 0);
  const coins = members.reduce((n, m) => n + m.coins, 0);
  return { ...row, members, lessons, goal: gangGoal(members.length), score: members.length ? Math.round(coins / members.length) : 0 };
}

export function gangIdOf(userId: string) {
  return (db.prepare("SELECT gang_id FROM gang_members WHERE user_id = ?").get(userId) as { gang_id: string } | undefined)?.gang_id ?? null;
}

export function getGang(gangId: string, since = weekWindow().since): Gang | null {
  const row = db.prepare("SELECT id, name, emoji, owner_id FROM gangs WHERE id = ?").get(gangId) as Parameters<typeof build>[0] | undefined;
  return row ? build(row, since) : null;
}

/** Todas las pandillas, ordenadas como en la liga de la semana. */
export function gangBoard(since = weekWindow().since, until?: string): Gang[] {
  const rows = db.prepare("SELECT id, name, emoji, owner_id FROM gangs ORDER BY created_at").all() as Parameters<typeof build>[0][];
  return rows
    .map((r) => build(r, since, until))
    .filter((g) => g.members.length > 0)
    .sort((a, b) => b.score - a.score || b.lessons - a.lessons);
}

export const gangRewardClaimed = (userId: string, week = weekWindow().key) =>
  !!db.prepare("SELECT 1 FROM gang_claims WHERE user_id = ? AND week = ?").get(userId, week);

/** Premio de la liga de pandillas de la semana pasada: cada miembro de la pandilla ganadora (si había al menos 2 pandillas). */
export function settleGangWeek() {
  const now = weekWindow();
  const last = weekWindow(new Date(Date.parse(now.since.replace(" ", "T") + "Z") - 864e5));
  const board = gangBoard(last.since, now.since).filter((g) => g.score > 0);
  if (board.length < 2) return;
  const ins = db.prepare(
    "INSERT OR IGNORE INTO coin_ledger (user_id, amount, kind, ref, note, created_at) VALUES (?, ?, 'pandilla', ?, ?, ?)",
  );
  for (const m of board[0].members) ins.run(m.id, GANG_WEEK_PRIZE, `liga:${last.key}`, `${board[0].emoji} ${board[0].name} ganó la semana`, now.since);
}
