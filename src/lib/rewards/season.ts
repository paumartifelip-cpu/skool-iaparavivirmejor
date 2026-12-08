import "server-only";
import { randomBytes } from "node:crypto";
import { NOT_RANKED } from "@/lib/rewards/coins";
import { db } from "@/lib/core/db";
import { cached } from "@/lib/core/memo";
import { seasonAt, TIER_POINTS, TIERS, tierReward } from "@/lib/game/game-rules";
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
  type Card = { id: string; name: string; image: string | null; focus: number };
  const read = async () => (await db.prepare("SELECT id, name, image, focus FROM cards WHERE season = ?").get(n)) as Card | undefined;
  // Sale en la cabecera de todas las páginas: una vez creado se guarda 60 s.
  const found = await cached(`season-card:${n}`, 60_000, read, ["cards"]);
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
  // Puntos, premios cogidos y cromo de la temporada a la vez (sale en la cabecera de todas las páginas).
  const [points, claimedRows, card] = await Promise.all([
    seasonPoints(userId, s),
    db.prepare("SELECT tier FROM season_claims WHERE user_id = ? AND season = ?").all(userId, s.n) as Promise<{ tier: number }[]>,
    seasonCard(s.n),
  ]);
  const tier = Math.min(TIERS, Math.floor(points / TIER_POINTS));
  const claimed = new Set(claimedRows.map((r) => r.tier));
  const tiers = Array.from({ length: TIERS }, (_, i) => {
    const k = i + 1;
    return { k, reward: tierReward(k), reached: k <= tier, claimed: claimed.has(k) };
  });
  return { ...s, points, tier, toNext: tier >= TIERS ? 0 : (tier + 1) * TIER_POINTS - points, tiers, card };
}
