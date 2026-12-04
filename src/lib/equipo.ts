import "server-only";
import { randomInt } from "node:crypto";
import { weekWindow } from "./coins";
import { db } from "./db";
import { dayKey, myGameCards } from "./game";
import {
  autoTeam,
  BECARIO,
  BOTS,
  cardRating,
  competitionOn,
  formOf,
  placeTeam,
  roleOf,
  ROLES,
  teamStats,
  TEAM,
  type Duel,
  type Placed,
  type Player,
  type Round,
} from "./equipo-rules";

/** Mis cromos como miembros del equipo. */
export function myPlayers(userId: string): Player[] {
  return myGameCards(userId).map((c) => ({
    id: c.id,
    name: c.name,
    image: c.image,
    rarity: c.rarity,
    level: c.level,
    holo: c.holo,
    shelf: c.shelf,
    role: roleOf(c.shelf),
    rating: cardRating(c.rarity, c.level, c.holo),
  }));
}

/** Lecciones completadas esta semana (dan la forma del equipo). */
export function lessonsThisWeek(userId: string) {
  return (db.prepare("SELECT COUNT(*) AS n FROM lesson_progress WHERE user_id = ? AND completed_at >= ?").get(userId, weekWindow().since) as { n: number }).n;
}

export const todayComp = () => competitionOn(dayKey());

/** Tus 5: los que elegiste (sin cromos que ya no tengas) o, si aún no has elegido, los mejores para hoy. */
export function slotsOf(userId: string, players = myPlayers(userId)) {
  const row = db.prepare("SELECT slots FROM equipo_lineups WHERE user_id = ?").get(userId) as { slots: string } | undefined;
  if (!row) return { slots: autoTeam(players, todayComp()), saved: false };
  const byId = new Map(players.map((p) => [p.id, p]));
  let ids: unknown = [];
  try {
    ids = JSON.parse(row.slots);
  } catch {}
  const list = Array.isArray(ids) ? ids : [];
  return { slots: Array.from({ length: TEAM }, (_, i) => (typeof list[i] === "string" ? byId.get(list[i]) ?? null : null)), saved: true };
}

/** El equipo de un alumno para la competición de hoy: miembros, forma, química y fuerza. */
export function teamOf(userId: string) {
  const players = myPlayers(userId);
  const { slots, saved } = slotsOf(userId, players);
  const comp = todayComp();
  const form = formOf(lessonsThisWeek(userId));
  const placed = placeTeam(slots, comp);
  return { players, slots, saved, comp, form, placed, stats: teamStats(placed, form) };
}

export function saveTeam(userId: string, ids: (string | null)[]) {
  db.prepare(
    `INSERT INTO equipo_lineups (user_id, slots, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET slots = excluded.slots, updated_at = excluded.updated_at`,
  ).run(userId, JSON.stringify(ids));
}

type Row = { day: string; comp: string; rival_name: string; rival_crest: string | null; rival_user: number; me: number; them: number; gf: number; ga: number; rounds: string; coins: number };

const toDuel = (r: Row): Duel => ({
  day: r.day,
  comp: r.comp,
  rival: { name: r.rival_name, crest: r.rival_crest, user: !!r.rival_user },
  me: r.me,
  them: r.them,
  gf: r.gf,
  ga: r.ga,
  rounds: JSON.parse(r.rounds) as Round[],
  coins: r.coins,
});

export function todayDuel(userId: string): Duel | null {
  const r = db.prepare("SELECT * FROM equipo_matches WHERE user_id = ? AND day = ?").get(userId, dayKey()) as Row | undefined;
  return r ? toDuel(r) : null;
}

export function recentDuels(userId: string, n = 6): Duel[] {
  return (db.prepare("SELECT * FROM equipo_matches WHERE user_id = ? ORDER BY day DESC LIMIT ?").all(userId, n) as Row[]).map(toDuel);
}

/** Victorias, empates y derrotas de esta semana. */
export function weekRecord(userId: string) {
  const rows = db.prepare("SELECT gf, ga FROM equipo_matches WHERE user_id = ? AND created_at >= ?").all(userId, weekWindow().since) as { gf: number; ga: number }[];
  return { w: rows.filter((r) => r.gf > r.ga).length, d: rows.filter((r) => r.gf === r.ga).length, l: rows.filter((r) => r.gf < r.ga).length };
}

const pick = <T,>(a: readonly T[]) => a[randomInt(a.length)];

type Side = { name: string; crest: string | null; user: boolean; strength: number; members: { name: string; image: string | null; rating: number; text: () => string }[]; extra: number };

const membersOf = (placed: Placed[]) =>
  placed.map((p) => ({
    name: p.player?.name ?? BECARIO.name,
    image: p.player?.image ?? BECARIO.image,
    rating: p.rating,
    text: () => (p.player ? pick(ROLES[p.player.role].acts) : BECARIO.act),
  }));

/** Rival de hoy: otro alumno de tu división que ya ha elegido su equipo; si no hay, un equipo de la escuela. */
function pickRival(userId: string, division: number): Side {
  const mates = db
    .prepare(
      `SELECT u.id, u.name, u.avatar FROM equipo_lineups o JOIN users u ON u.id = o.user_id
       JOIN user_division d ON d.user_id = u.id WHERE d.division = ? AND u.role <> 'admin' AND u.id <> ?`,
    )
    .all(division, userId) as { id: string; name: string; avatar: string | null }[];
  if (mates.length) {
    const m = pick(mates);
    const t = teamOf(m.id);
    return { name: `Equipo de ${m.name.split(" ")[0]}`, crest: m.avatar, user: true, strength: t.stats.strength, members: membersOf(t.placed), extra: t.stats.chemBonus + t.form.bonus };
  }
  const bot = pick(BOTS);
  // Los equipos de la escuela son más fuertes cuanto más alta es tu división
  const base = 52 + (10 - division) * 3;
  const members = Array.from({ length: TEAM }, () => ({ name: bot.name, image: bot.crest, rating: base + randomInt(-4, 7), text: () => pick(bot.acts) }));
  const strength = Math.round(members.reduce((n, x) => n + x.rating, 0) / TEAM) + 3;
  return { name: bot.name, crest: bot.crest, user: false, strength, members, extra: 3 };
}

/** Juega el duelo de hoy: 5 rondas, cada miembro contra uno del rival. Lo decide el servidor. */
export function simulate(userId: string, division: number) {
  const me = teamOf(userId);
  const rival = pickRival(userId, division);
  const mine = membersOf(me.placed);
  const extra = me.stats.chemBonus + me.form.bonus;
  const rounds: Round[] = mine.map((a, i) => {
    const b = rival.members[i];
    return {
      n: i + 1,
      me: { name: a.name, image: a.image, pts: Math.max(1, a.rating + extra + randomInt(-12, 13)), text: a.text() },
      rival: { name: b.name, image: b.image, pts: Math.max(1, b.rating + rival.extra + randomInt(-12, 13)), text: b.text() },
    };
  });
  const gf = rounds.filter((r) => r.me.pts > r.rival.pts).length;
  const ga = rounds.filter((r) => r.me.pts < r.rival.pts).length;
  return { comp: me.comp, me: me.stats.strength, rival, gf, ga, rounds };
}
