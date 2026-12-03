import "server-only";
import { balanceOf, leagueFor, NOT_RANKED, weekWindow } from "./coins";
import { db } from "./db";
import { shieldedToday } from "./game";
import { eventAt, INSPECTION_PCT, PIQUES_PER_WEEK, type PiqueKind } from "./game-rules";

/** Cartas por semana: 2 en la «Semana del caos», ninguna en la «Semana de la paz». */
export function piquesPerWeek() {
  const ev = eventAt().code;
  return ev === "caos" ? 2 : ev === "paz" ? 0 : PIQUES_PER_WEEK;
}

/** Datos de las cartas de pique: quién está en tu liga, a quién puedes elegir y qué te han hecho. */

const ACTIVE_DAYS = 14; // solo cuentan los miembros que han entrado en las dos últimas semanas

/** Cartas que ha usado esta semana (las devoluciones no cuentan). */
export function piquesLeft(userId: string) {
  const { since } = weekWindow();
  const used = (
    db
      .prepare("SELECT COUNT(*) AS n FROM pique_log WHERE actor_id = ? AND revenge_of IS NULL AND created_at >= ?")
      .get(userId, since) as { n: number }
  ).n;
  return Math.max(0, piquesPerWeek() - used);
}

/** Liga de la semana de cada miembro (por monedas ganadas esta semana). */
function weekLeagues() {
  const { since } = weekWindow();
  const rows = db
    .prepare(
      `SELECT user_id, SUM(coins) AS c FROM coin_events
       WHERE coins > 0 AND source NOT IN ${NOT_RANKED} AND at >= ? GROUP BY user_id`,
    )
    .all(since) as { user_id: string; c: number }[];
  return new Map(rows.map((r) => [r.user_id, leagueFor(r.c).name]));
}

export type Member = { id: string; name: string; avatar: string | null; balance: number; shielded: boolean };

function activeMembers(): Omit<Member, "balance" | "shielded">[] {
  return db
    .prepare(
      `SELECT id, name, avatar FROM users
       WHERE last_seen_at >= datetime('now', '-${ACTIVE_DAYS} days') ORDER BY name`,
    )
    .all() as Omit<Member, "balance" | "shielded">[];
}

/** Miembros a los que se les puede hacer un pique (todos los activos menos yo), los más ricos primero. */
export function piqueTargets(userId: string): Member[] {
  return activeMembers()
    .filter((m) => m.id !== userId)
    .map((m) => ({ ...m, balance: balanceOf(m.id), shielded: shieldedToday(m.id) }))
    .sort((a, b) => b.balance - a.balance);
}

/** Los de mi liga esta semana (yo incluido). */
export function leagueMates(userId: string) {
  const leagues = weekLeagues();
  const mine = leagues.get(userId) ?? leagueFor(0).name;
  const ids = new Set(activeMembers().map((m) => m.id));
  ids.add(userId);
  return { league: mine, ids: [...ids].filter((id) => (leagues.get(id) ?? leagueFor(0).name) === mine) };
}

/** A quién le tocaría la inspección ahora: el que más monedas tiene guardadas en mi liga (sin escudo y sin contarme). */
export function inspectionPreview(userId: string) {
  const { league, ids } = leagueMates(userId);
  const others = ids.filter((id) => id !== userId);
  const candidates = others
    .map((id) => ({ id, balance: balanceOf(id), shielded: shieldedToday(id) }))
    .filter((c) => c.balance >= 10)
    .sort((a, b) => b.balance - a.balance);
  const richest = candidates[0];
  const target = candidates.find((c) => !c.shielded);
  const name = (id: string) => (db.prepare("SELECT name FROM users WHERE id = ?").get(id) as { name: string }).name;
  return {
    league,
    people: ids.length,
    target: target
      ? { id: target.id, name: name(target.id), balance: target.balance, take: Math.max(1, Math.floor((target.balance * INSPECTION_PCT) / 100)) }
      : null,
    richestShielded: richest && richest.shielded ? name(richest.id) : null,
  };
}

/** Copias que se pueden cambiar con otro miembro: lo que yo doy (él tiene ese cromo) y lo que me llevo (yo tengo ese cromo). */
export function tradeOptions(userId: string, targetId: string) {
  const q = `SELECT k.id, k.name, COALESCE(k.image, c.cover) AS image, k.focus, k.rarity, a.copies
     FROM user_cards a JOIN user_cards b ON b.card_id = a.card_id AND b.user_id = ?
     JOIN cards k ON k.id = a.card_id LEFT JOIN courses c ON c.id = k.course_id
     WHERE a.user_id = ? AND a.copies > 0 AND k.active = 1 ORDER BY k.name`;
  type Opt = { id: string; name: string; image: string | null; focus: number; rarity: string; copies: number };
  return {
    give: db.prepare(q).all(targetId, userId) as Opt[],
    take: db.prepare(q).all(userId, targetId) as Opt[],
  };
}

export type PiqueEvent = {
  id: string;
  kind: PiqueKind;
  actor_id: string;
  actor_name: string;
  actor_avatar: string | null;
  target_id: string;
  target_name: string;
  amount: number;
  detail: string;
  revenge_of: string | null;
  created_at: string;
  revenged: number;
};

const EVENT_SELECT = `SELECT p.id, p.kind, p.actor_id, a.name AS actor_name, a.avatar AS actor_avatar, p.target_id, t.name AS target_name,
    p.amount, p.detail, p.revenge_of, p.created_at,
    (SELECT COUNT(*) FROM pique_log r WHERE r.revenge_of = p.id) AS revenged
  FROM pique_log p JOIN users a ON a.id = p.actor_id JOIN users t ON t.id = p.target_id`;

/** Lo que me han hecho y todavía no he visto. */
export function piquesAgainst(userId: string, onlyUnseen = false): PiqueEvent[] {
  return db
    .prepare(
      `${EVENT_SELECT} WHERE p.target_id = ? ${onlyUnseen ? "AND p.seen_at IS NULL" : "AND p.created_at >= datetime('now', '-7 days')"}
       ORDER BY p.created_at DESC LIMIT 10`,
    )
    .all(userId) as PiqueEvent[];
}

export function unseenPiques(userId: string) {
  return (db.prepare("SELECT COUNT(*) AS n FROM pique_log WHERE target_id = ? AND seen_at IS NULL").get(userId) as { n: number }).n;
}

/** Lo último que ha pasado en el juego (para todos). */
export function piqueFeed(limit = 8): PiqueEvent[] {
  return db.prepare(`${EVENT_SELECT} ORDER BY p.created_at DESC LIMIT ?`).all(limit) as PiqueEvent[];
}

export function getPique(id: string): PiqueEvent | undefined {
  return db.prepare(`${EVENT_SELECT} WHERE p.id = ?`).get(id) as PiqueEvent | undefined;
}
