import "server-only";
import { randomUUID } from "node:crypto";
import { db, tx } from "@/lib/core/db";
import { streakOf } from "@/lib/rewards/achievements";
import { BADGES } from "@/lib/rewards/card-designs";
import { FRAMES, type FrameId } from "@/lib/game/game-rules";
import { TEMPLE_PIECES, templeAt, templeGiftText, type TempleGift } from "@/lib/game/temples";

/** Nombres de lo exclusivo de un premio, para contarlo bien («marco de mármol»). */
export function giftNames(g: TempleGift) {
  return {
    frame: g.frame ? FRAMES[g.frame as FrameId]?.name.replace(/^Marco/, "marco") : undefined,
    badge: g.badge ? `insignia ${BADGES[g.badge]?.name ?? ""} ${BADGES[g.badge]?.emoji ?? ""}`.trim() : undefined,
  };
}

/** Los templos que has terminado (tu colección), del primero al último. */
export async function templesOf(userId: string) {
  const rows = (await db.prepare("SELECT n, temple, finished_at FROM streak_temples WHERE user_id = ? ORDER BY n").all(userId)) as {
    n: number;
    temple: string;
    finished_at: string;
  }[];
  return rows.map((r) => ({ ...templeAt(r.n), finishedAt: r.finished_at }));
}

/**
 * Al llegar a 30, 60, 90… días seguidos se termina un templo: se guarda en la colección, se entrega su premio
 * y salta un aviso. Cada templo va con su racha (el día en que empezó) y su número dentro de ella, así no se da dos veces.
 * Se llama en cada visita (junto a los logros): sin racha larga no hace ninguna consulta más.
 */
export async function checkTemples(userId: string) {
  const s = await streakOf(userId);
  const want = Math.floor(s.current / TEMPLE_PIECES);
  if (!want) return;
  const runStart = s.days[s.current - 1];
  const have = new Set(
    ((await db.prepare("SELECT k FROM streak_temples WHERE user_id = ? AND run_start = ?").all(userId, runStart)) as { k: number }[]).map((r) => Number(r.k)),
  );
  for (let k = 1; k <= want; k++) if (!have.has(k)) await finishTemple(userId, runStart, k);
}

async function finishTemple(userId: string, runStart: string, k: number) {
  await tx(async () => {
    const n = Number(((await db.prepare("SELECT COUNT(*) AS n FROM streak_temples WHERE user_id = ?").get(userId)) as { n: number }).n);
    const t = templeAt(n);
    const ins = await db
      .prepare("INSERT INTO streak_temples (user_id, run_start, k, n, temple) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
      .run(userId, runStart, k, n, t.id);
    if (!Number(ins.changes)) return;
    const ref = `templo:${runStart}:${k}`;
    const g = t.gift;
    const pack = db.prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, 'oro', ?) ON CONFLICT DO NOTHING");
    for (let i = 1; i <= g.gold; i++) await pack.run(randomUUID(), userId, `${ref}:${i}`);
    await db
      .prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'templo', ?, ?) ON CONFLICT DO NOTHING")
      .run(userId, g.coins, ref, `${t.name} terminado`);
    // Lo exclusivo es tuyo para siempre y te lo pones al momento (la insignia, solo si no llevabas ninguna)
    if (g.frame) {
      await db.prepare("INSERT INTO user_items (user_id, item_id) VALUES (?, ?) ON CONFLICT DO NOTHING").run(userId, `frame:${g.frame}`);
      await db.prepare("UPDATE users SET frame = ? WHERE id = ?").run(g.frame, userId);
    }
    if (g.badge) {
      await db.prepare("INSERT INTO user_items (user_id, item_id) VALUES (?, ?) ON CONFLICT DO NOTHING").run(userId, `badge:${g.badge}`);
      await db.prepare("UPDATE users SET badge = ? WHERE id = ? AND badge IS NULL").run(g.badge, userId);
    }
    await db
      .prepare("INSERT INTO game_notices (user_id, code, emoji, title, text, href) VALUES (?, ?, '🏛️', ?, ?, '/juego/objetivos/racha') ON CONFLICT DO NOTHING")
      .run(userId, ref, `¡${t.name} terminado!`, `${TEMPLE_PIECES} días seguidos. Te llevas ${templeGiftText(g, giftNames(g))}. Ya está en tu colección.`);
  });
}
