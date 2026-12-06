import "server-only";
import { randomInt } from "node:crypto";
import { db } from "@/lib/core/db";
import { weekEvent } from "@/lib/game/game-events";
import { PACK_SALE } from "@/lib/game/game-rules";

/**
 * Sobres, niveles y producción de los cromos.
 * - Los sobres dan COPIAS de cromos que ya tienes (los cromos de curso solo se consiguen terminando el curso).
 * - Copias + monedas suben el cromo de nivel (1–5).
 * - Cada cromo produce monedas al día según su rareza, su nivel y si es holográfico. El almacén se llena en 24 h.
 */

import { LEVEL_COST, MAX_LEVEL } from "@/lib/rewards/card-levels";
export { BASE_RATE, cardRate, LEVEL_COST, MAX_LEVEL, MINT_CAP_HOURS } from "@/lib/rewards/card-levels";

export const PACKS = [
  { id: "normal", name: "Sobre normal", emoji: "🎴", price: 100, cards: 3, odds: { comun: 75, plata: 20, oro: 5 } },
  { id: "grande", name: "Sobre grande", emoji: "🎁", price: 250, cards: 8, odds: { comun: 60, plata: 30, oro: 10 } },
] as const;
export type PackId = (typeof PACKS)[number]["id"];

/** Precio del sobre ahora mismo (la «Semana de rebajas» lo deja un 30 % más barato). */
export async function packPrice(pack: (typeof PACKS)[number]) {
  return (await weekEvent()).code === "rebajas" ? Math.round(pack.price * PACK_SALE) : pack.price;
}

/** Mete en el álbum las copias de un sobre (comprado o de premio). Devuelve los ids de los cromos que han salido. */
export async function grantPack(userId: string, packId: PackId): Promise<string[]> {
  const owned = await ownedCards(userId);
  if (!owned.length) return [];
  const ids = drawPack(owned, PACKS.find((p) => p.id === packId)!);
  const up = db.prepare("UPDATE user_cards SET copies = copies + 1 WHERE user_id = ? AND card_id = ?");
  for (const id of ids) await up.run(userId, id);
  return ids;
}

type Owned = { card_id: string; rarity: string; level: number; copies: number; holo_at: string | null };

export async function ownedCards(userId: string): Promise<Owned[]> {
  return await db
      .prepare(
        `SELECT u.card_id, k.rarity, u.level, u.copies, u.holo_at FROM user_cards u JOIN cards k ON k.id = u.card_id
       WHERE u.user_id = ? AND k.active = 1`,
      )
      .all(userId) as Owned[];
}

/** Elige las copias de un sobre entre los cromos que ya tiene el usuario. */
export function drawPack(owned: Owned[], pack: (typeof PACKS)[number]): string[] {
  const by = (r: string) => owned.filter((o) => o.rarity === r);
  const out: string[] = [];
  for (let i = 0; i < pack.cards; i++) {
    let roll = randomInt(100);
    const rarity = (Object.entries(pack.odds).find(([, pct]) => (roll -= pct) < 0)?.[0] ?? "comun") as string;
    // Si no tiene ningún cromo de esa rareza, baja a la siguiente (oro → plata → normal) y, si no, cualquiera
    const pool = [rarity, "plata", "comun"].map(by).find((l) => l.length) ?? owned;
    out.push(pool[randomInt(pool.length)].card_id);
  }
  return out;
}

// ---------- Producción ----------

export type PackDrop = {
  card_id: string;
  name: string;
  image: string | null;
  focus: number;
  rarity: string;
  course_title: string | null;
  level: number;
  copies: number; // copias después del sobre
  need: number | null; // copias que pide el siguiente nivel (null = nivel máximo)
};

/** Cómo se enseñan las copias de un sobre (cada carta con las copias que tenía justo en ese momento). */
export async function packDropsFor(userId: string, ids: string[]): Promise<PackDrop[]> {
  const info = db.prepare(
    `SELECT k.id AS card_id, k.name, COALESCE(k.image, c.cover) AS image, k.focus, k.rarity, c.title AS course_title, u.level, u.copies
     FROM user_cards u JOIN cards k ON k.id = u.card_id LEFT JOIN courses c ON c.id = k.course_id
     WHERE u.user_id = ? AND u.card_id = ?`,
  );
  // Cada carta muestra cuántas copias tenía justo en ese momento del sobre
  const after = new Map<string, number>();
  const drops: PackDrop[] = [];
  for (const id of ids) {
    const r = (await info.get(userId, id)) as Omit<PackDrop, "need">;
    const total = r.copies;
    const seen = (after.get(id) ?? 0) + 1;
    after.set(id, seen);
    const dupes = ids.filter((x) => x === id).length;
    drops.push({ ...r, copies: total - dupes + seen, need: r.level >= MAX_LEVEL ? null : LEVEL_COST[r.level].copies });
  }
  return drops;
}

