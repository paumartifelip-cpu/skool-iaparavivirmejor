import "server-only";
import { randomInt } from "node:crypto";
import { weekWindow } from "./coins";
import { db } from "./db";
import { dayKey, myGameCards } from "./game";
import {
  autoLineup,
  BOTS,
  cardRating,
  CANTERANO,
  formOf,
  isFormation,
  lineOf,
  placeTeam,
  teamStats,
  XI,
  type Formation,
  type Match,
  type MatchEvent,
  type Player,
} from "./once-rules";

/** Mis cromos como jugadores. */
export function myPlayers(userId: string): Player[] {
  return myGameCards(userId).map((c) => ({
    id: c.id,
    name: c.name,
    image: c.image,
    rarity: c.rarity,
    level: c.level,
    holo: c.holo,
    shelf: c.shelf,
    line: lineOf(c.shelf),
    rating: cardRating(c.rarity, c.level, c.holo),
  }));
}

/** Lecciones completadas esta semana (dan la forma del equipo). */
export function lessonsThisWeek(userId: string) {
  return (db.prepare("SELECT COUNT(*) AS n FROM lesson_progress WHERE user_id = ? AND completed_at >= ?").get(userId, weekWindow().since) as { n: number }).n;
}

/** Tu once: el que guardaste (sin cromos que ya no tengas) o, si aún no has hecho ninguno, el mejor posible. */
export function lineupOf(userId: string, players = myPlayers(userId)) {
  const row = db.prepare("SELECT formation, slots FROM once_lineups WHERE user_id = ?").get(userId) as { formation: string; slots: string } | undefined;
  const byId = new Map(players.map((p) => [p.id, p]));
  if (row && isFormation(row.formation)) {
    let ids: unknown = [];
    try {
      ids = JSON.parse(row.slots);
    } catch {}
    const list = Array.isArray(ids) ? ids : [];
    const slots = Array.from({ length: XI }, (_, i) => (typeof list[i] === "string" ? byId.get(list[i]) ?? null : null));
    return { formation: row.formation as Formation, slots, saved: true };
  }
  const formation: Formation = "4-3-3";
  return { formation, slots: autoLineup(formation, players), saved: false };
}

/** Media, química, forma y fuerza de un equipo. */
export function teamOf(userId: string) {
  const players = myPlayers(userId);
  const lineup = lineupOf(userId, players);
  const form = formOf(lessonsThisWeek(userId));
  const placed = placeTeam(lineup.formation, lineup.slots);
  return { players, lineup, form, placed, stats: teamStats(placed, form) };
}

export function saveLineup(userId: string, formation: Formation, ids: (string | null)[]) {
  db.prepare(
    `INSERT INTO once_lineups (user_id, formation, slots, updated_at) VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET formation = excluded.formation, slots = excluded.slots, updated_at = excluded.updated_at`,
  ).run(userId, formation, JSON.stringify(ids));
}

type Row = { day: string; rival_name: string; rival_crest: string | null; rival_user: number; me: number; them: number; gf: number; ga: number; events: string; coins: number };

const toMatch = (r: Row): Match => ({
  day: r.day,
  rival: { name: r.rival_name, crest: r.rival_crest, user: !!r.rival_user },
  me: r.me,
  them: r.them,
  gf: r.gf,
  ga: r.ga,
  events: JSON.parse(r.events) as MatchEvent[],
  coins: r.coins,
});

export function todayMatch(userId: string): Match | null {
  const r = db.prepare("SELECT * FROM once_matches WHERE user_id = ? AND day = ?").get(userId, dayKey()) as Row | undefined;
  return r ? toMatch(r) : null;
}

export function recentMatches(userId: string, n = 6): Match[] {
  return (db.prepare("SELECT * FROM once_matches WHERE user_id = ? ORDER BY day DESC LIMIT ?").all(userId, n) as Row[]).map(toMatch);
}

/** Victorias, empates y derrotas de esta semana. */
export function weekRecord(userId: string) {
  const rows = db.prepare("SELECT gf, ga FROM once_matches WHERE user_id = ? AND created_at >= ?").all(userId, weekWindow().since) as { gf: number; ga: number }[];
  return {
    w: rows.filter((r) => r.gf > r.ga).length,
    d: rows.filter((r) => r.gf === r.ga).length,
    l: rows.filter((r) => r.gf < r.ga).length,
  };
}

/** Rival de hoy: otro alumno de tu división que ya ha montado su once; si no hay, un equipo de la escuela. */
function pickRival(userId: string, division: number) {
  const mates = db
    .prepare(
      `SELECT u.id, u.name, u.avatar FROM once_lineups o JOIN users u ON u.id = o.user_id
       JOIN user_division d ON d.user_id = u.id WHERE d.division = ? AND u.role <> 'admin' AND u.id <> ?`,
    )
    .all(division, userId) as { id: string; name: string; avatar: string | null }[];
  if (mates.length) {
    const m = mates[randomInt(mates.length)];
    const t = teamOf(m.id);
    return { name: `Once de ${m.name.split(" ")[0]}`, crest: m.avatar, user: true, strength: t.stats.strength, scorers: scorersOf(t.placed) };
  }
  const bot = BOTS[randomInt(BOTS.length)];
  // Los equipos de la escuela son más fuertes cuanto más alta es tu división
  const strength = 54 + (10 - division) * 3 + randomInt(-3, 5);
  return { name: bot.name, crest: bot.crest, user: false, strength, scorers: ["su delantero", "su capitán", "un despiste", "su medio", "un rebote"] };
}

/** Quién puede marcar: los de arriba, más veces. */
function scorersOf(placed: ReturnType<typeof placeTeam>) {
  const weight = { DEL: 5, MED: 3, DEF: 1, POR: 0 };
  return placed.flatMap((p) => Array(weight[p.slot.line]).fill(p.player?.name ?? CANTERANO.name) as string[]);
}

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

function goals(self: number, other: number) {
  const chances = clamp(4 + Math.round((self - 62) / 8), 2, 8);
  const p = clamp(0.26 + (self - other) * 0.013, 0.06, 0.6);
  let g = 0;
  for (let i = 0; i < chances; i++) if (randomInt(1000) < p * 1000) g++;
  return g;
}

/** Juega el partido de hoy: lo decide el servidor (fuerza de cada equipo y un poco de suerte). */
export function simulate(userId: string, division: number) {
  const me = teamOf(userId);
  const rival = pickRival(userId, division);
  const gf = goals(me.stats.strength, rival.strength);
  const ga = goals(rival.strength, me.stats.strength);
  const mine = scorersOf(me.placed);
  const mins = new Set<number>();
  const minute = () => {
    let m = randomInt(2, 91);
    while (mins.has(m)) m = randomInt(2, 91);
    mins.add(m);
    return m;
  };
  const events: MatchEvent[] = [
    ...Array.from({ length: gf }, () => ({ min: minute(), side: "me" as const, who: mine[randomInt(mine.length)] })),
    ...Array.from({ length: ga }, () => ({ min: minute(), side: "rival" as const, who: rival.scorers[randomInt(rival.scorers.length)] })),
  ].sort((a, b) => a.min - b.min);
  return { me: me.stats.strength, rival, gf, ga, events };
}
