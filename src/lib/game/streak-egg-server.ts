import "server-only";
import { randomUUID } from "node:crypto";
import { db, tx } from "@/lib/core/db";
import { streakOf } from "@/lib/rewards/achievements";
import { EGG_COINS, EGG_DAYS } from "@/lib/game/streak-egg";

/** Huevos misteriosos ya abiertos por este alumno (del más reciente al primero). */
export async function hatchedEggsOf(userId: string): Promise<{ n: number; finishedAt: string }[]> {
  const rows = (await db
    .prepare("SELECT n, finished_at FROM streak_temples WHERE user_id = ? ORDER BY n DESC")
    .all(userId)) as { n: number; finished_at: string }[];
  return rows.map((r) => ({ n: Number(r.n), finishedAt: r.finished_at }));
}

/**
 * Al llegar a 14, 28, 42… días seguidos se abre un huevo misterioso:
 * entrega un sobre dorado (personaje de Oro garantizado) + monedas y manda un aviso.
 * Cada huevo va asociado a su racha (`run_start`) y su número (`k`), así nunca se da dos veces.
 */
export async function checkStreakEgg(userId: string) {
  const s = await streakOf(userId);
  const want = Math.floor(s.current / EGG_DAYS);
  if (!want) return;
  const runStart = s.days[s.current - 1];
  const have = new Set(
    ((await db.prepare("SELECT k FROM streak_temples WHERE user_id = ? AND run_start = ?").all(userId, runStart)) as { k: number }[]).map((r) => Number(r.k)),
  );
  for (let k = 1; k <= want; k++) if (!have.has(k)) await hatchEgg(userId, runStart, k);
}

async function hatchEgg(userId: string, runStart: string, k: number) {
  await tx(async () => {
    const n = Number(((await db.prepare("SELECT COUNT(*) AS n FROM streak_temples WHERE user_id = ?").get(userId)) as { n: number }).n);
    const ins = await db
      .prepare("INSERT INTO streak_temples (user_id, run_start, k, n, temple) VALUES (?, ?, ?, ?, 'huevo') ON CONFLICT DO NOTHING")
      .run(userId, runStart, k, n);
    if (!Number(ins.changes)) return;
    const ref = `huevo:${runStart}:${k}`;
    await db
      .prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, 'oro', ?) ON CONFLICT DO NOTHING")
      .run(randomUUID(), userId, `${ref}:1`);
    await db
      .prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'templo', ?, ?) ON CONFLICT DO NOTHING")
      .run(userId, EGG_COINS, ref, `Huevo misterioso #${n + 1} abierto`);
    await db
      .prepare("INSERT INTO game_notices (user_id, code, emoji, title, text, href) VALUES (?, ?, '🥚', ?, ?, '/juego/personajes') ON CONFLICT DO NOTHING")
      .run(
        userId,
        ref,
        "¡Tu huevo misterioso se ha abierto!",
        `${EGG_DAYS} días seguidos. Ha nacido un personaje de Oro (+${EGG_COINS} monedas). Entra en Mis personajes para abrirlo.`,
      );
  });
}
