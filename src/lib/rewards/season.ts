import "server-only";
import { randomBytes } from "node:crypto";
import { NOT_RANKED } from "@/lib/rewards/coins";
import { db } from "@/lib/core/db";
import { SEASON_PRIZES, seasonAt, TIER_POINTS, TIERS, tierReward } from "@/lib/game/game-rules";
import { getCommunity } from "@/lib/courses/queries";

/**
 * Temporadas de 8 semanas: pase gratis de 30 escalones, cromo que solo sale esa temporada,
 * clasificación de temporada y premio final. Al acabar, los cromos y el nivel se quedan; la ciudad y la clasificación empiezan de cero.
 */

const sqlDate = (iso: string) => iso.slice(0, 19).replace("T", " ");

/** Puntos de temporada = monedas ganadas aprendiendo y jugando durante la temporada (los premios no cuentan). */
export async function seasonPoints(userId: string, s = seasonAt()) {
  return (
    await db
            .prepare(
              `SELECT COALESCE(SUM(xp), 0) AS n FROM xp_events WHERE user_id = ? AND at >= ? AND at < ? AND source NOT IN ${NOT_RANKED}`,
            )
            .get(userId, sqlDate(s.start), sqlDate(s.end)) as { n: number }
  ).n;
}

/** El cromo especial de una temporada (se crea la primera vez que hace falta). Va al final del álbum. */
export async function seasonCard(n = seasonAt().n) {
  const found = await db.prepare("SELECT id, name, image, focus FROM cards WHERE season = ?").get(n) as
    | { id: string; name: string; image: string | null; focus: number }
    | undefined;
  if (found) return found;
  const s = seasonAt();
  const id = randomBytes(8).toString("hex");
  const image = (await getCommunity()).avatar;
  await db.prepare(
        `INSERT INTO cards (id, course_id, name, description, focus, rarity, active, position, season, image)
     VALUES (?, NULL, ?, ?, 30, 'oro', 1, ?, ?, ?)`,
      ).run(
        id,
        `Temporada ${n}: ${s.name}`,
        `Personaje de la temporada ${n}. Solo se consigue llegando al último escalón del pase de esa temporada.`,
        1000 + n,
        n,
        image,
      );
  return { id, name: `Temporada ${n}: ${s.name}`, image, focus: 30 };
}

export async function seasonState(userId: string) {
  const s = seasonAt();
  const points = await seasonPoints(userId, s);
  const tier = Math.min(TIERS, Math.floor(points / TIER_POINTS));
  const claimed = new Set(
    (await db.prepare("SELECT tier FROM season_claims WHERE user_id = ? AND season = ?").all(userId, s.n) as { tier: number }[]).map((r) => r.tier),
  );
  const tiers = Array.from({ length: TIERS }, (_, i) => {
    const k = i + 1;
    return { k, reward: tierReward(k), reached: k <= tier, claimed: claimed.has(k) };
  });
  return { ...s, points, tier, toNext: tier >= TIERS ? 0 : (tier + 1) * TIER_POINTS - points, tiers, card: await seasonCard(s.n) };
}

export type SeasonRow = { id: string; name: string; avatar: string | null; frame: string | null; points: number };

export async function seasonBoard(limit = 10, s = seasonAt()): Promise<SeasonRow[]> {
  return await db
      .prepare(
        `SELECT id, name, avatar, frame, points FROM (
         SELECT u.id, u.name, u.avatar, u.frame, u.created_at,
           (SELECT COALESCE(SUM(e.xp), 0) FROM xp_events e WHERE e.user_id = u.id AND e.at >= ? AND e.at < ? AND e.source NOT IN ${NOT_RANKED}) AS points
         FROM users u) t
       WHERE points > 0 ORDER BY points DESC, created_at LIMIT ?`,
      )
      .all(sqlDate(s.start), sqlDate(s.end), limit) as SeasonRow[];
}

/** Premio final de la temporada pasada (1º, 2º y 3º). Se puede llamar siempre: cada premio se apunta una sola vez. */
export async function settleLastSeason() {
  const now = seasonAt();
  if (now.n <= 1) return;
  const last = seasonAt(new Date(Date.parse(now.start) - 864e5));
  const ins = db.prepare(
    "INSERT INTO coin_ledger (user_id, amount, kind, ref, note, created_at) VALUES (?, ?, 'season_final', ?, ?, ?) ON CONFLICT DO NOTHING",
  );
  for (const [i, r] of (await seasonBoard(3, last)).entries())
    await ins.run(r.id, SEASON_PRIZES[i], String(last.n), `${i + 1}º de la temporada ${last.n}`, sqlDate(now.start));
}
