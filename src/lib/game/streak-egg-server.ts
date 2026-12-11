import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { db, tx } from "@/lib/core/db";
import { streakOf } from "@/lib/rewards/achievements";
import { EGG_REWARDS, type EggReward, type EggStage, type EggTier, type EggVisualState } from "@/lib/game/streak-egg";

/**
 * Duración y rareza secretas del huevo número `k` (1, 2, 3…) dentro de una racha (`runStart`).
 * Determinista por usuario + inicio de racha + k: nadie puede recargar para cambiarlo,
 * y cada huevo dura entre 3 y 21 días según su tamaño:
 * - Pequeño (3–6 días, ~35 %): se abre pronto → premio normal
 * - Grande (7–13 días, ~45 %): crece bastante → buen premio
 * - Gigante (14–21 días, ~20 %): crece muchísimo → personaje de Oro + 200 monedas
 */
function rollEgg(userId: string, runStart: string, k: number, firstEver = false): { target: number; reward: EggReward } {
  const buf = createHash("sha256").update(`huevo:${userId}:${runStart}:${k}`).digest();
  // El primer huevo de cada alumno siempre es pequeño (3–6 días): abre el 3.er hueco dentro de su primera semana
  const roll = firstEver ? 0 : buf.readUInt16BE(0) % 100;
  const pick = buf.readUInt16BE(2);
  let tier: EggTier;
  let min: number;
  let max: number;
  if (roll < 35) {
    tier = "pequeno";
    min = 3;
    max = 6;
  } else if (roll < 80) {
    tier = "grande";
    min = 7;
    max = 13;
  } else {
    tier = "gigante";
    min = 14;
    max = 21;
  }
  const target = min + (pick % (max - min + 1));
  return { target, reward: EGG_REWARDS[tier] };
}

/** Desde cuándo vale lo del primer huevo pequeño (las rachas de antes siguen como estaban). */
const SMALL_FIRST_FROM = "2026-12-11";

/** ¿Es la racha de su primer huevo? Sí si empezó después del cambio y no ha abierto ningún huevo en rachas anteriores. Fijo durante toda la racha. */
async function firstEggRun(userId: string, runStart: string) {
  if (runStart < SMALL_FIRST_FROM) return false;
  const r = (await db.prepare("SELECT COUNT(*) AS n FROM streak_temples WHERE user_id = ? AND run_start <> ?").get(userId, runStart)) as { n: number };
  return Number(r.n) === 0;
}

/** Calcula qué huevos deberían haberse abierto ya en la racha actual y en qué punto está el huevo en curso. */
function evaluateRun(userId: string, runStart: string, currentStreak: number, firstEver = false) {
  const hatched: { k: number; target: number; reward: EggReward }[] = [];
  let remaining = currentStreak;
  let k = 1;
  while (remaining > 0) {
    const egg = rollEgg(userId, runStart, k, firstEver && k === 1);
    if (remaining >= egg.target) {
      hatched.push({ k, ...egg });
      remaining -= egg.target;
      k++;
    } else {
      return { hatched, current: { k, daysInEgg: remaining, ...egg } };
    }
  }
  const next = rollEgg(userId, runStart, k, firstEver && k === 1);
  return { hatched, current: { k, daysInEgg: 0, ...next } };
}

/** Estado visual seguro del huevo actual (NO expone cuántos días faltan al navegador). */
export async function eggStateOf(userId: string): Promise<EggVisualState> {
  const s = await streakOf(userId);
  if (s.current <= 0) {
    return { stage: 0, scale: 0.76, daysInEgg: 0, hatchedToday: null };
  }
  const runStart = s.days[s.current - 1];
  const { hatched, current } = evaluateRun(userId, runStart, s.current, await firstEggRun(userId, runStart));
  // Si hoy justo se completó un huevo (remaining === 0), mostramos ese huevo recién abierto (fase 9)
  if (current.daysInEgg === 0 && hatched.length > 0) {
    const last = hatched[hatched.length - 1];
    // Si ya ha abierto el premio, no se queda mirando el cascarón roto: ya tiene su huevo nuevo
    const left = (await db
      .prepare("SELECT COUNT(*) AS n FROM vm_packs WHERE user_id = ? AND ref LIKE ? AND opened_at IS NULL")
      .get(userId, `huevo:${runStart}:${last.k}:%`)) as { n: number };
    if (Number(left.n) === 0) return { stage: 0, scale: 0.76, daysInEgg: 0, hatchedToday: null, fresh: true };
    const scale = Math.min(1.16, 0.78 + last.target * 0.022);
    return { stage: 9, scale, daysInEgg: last.target, hatchedToday: last.reward };
  }
  const ratio = current.daysInEgg / current.target;
  // 8 fases intermedias de agrietado (1..8) repartidas automáticamente según la duración secreta de este huevo
  const stage = Math.min(8, Math.max(1, Math.round(ratio * 8))) as EggStage;
  // Crece físicamente cada día que aguanta sin romperse (los gigantes se ven enormes)
  const scale = Math.min(1.16, 0.76 + current.daysInEgg * 0.024);
  return { stage, scale, daysInEgg: current.daysInEgg, hatchedToday: null };
}

/** Huevos misteriosos ya abiertos por este alumno (del más reciente al primero). */
export async function hatchedEggsOf(userId: string): Promise<{ n: number; tier: EggTier; label: string; rewardText: string; finishedAt: string }[]> {
  const rows = (await db
    .prepare("SELECT n, temple, finished_at FROM streak_temples WHERE user_id = ? ORDER BY n DESC")
    .all(userId)) as { n: number; temple: string; finished_at: string }[];
  return rows.map((r) => {
    const tier: EggTier = r.temple === "pequeno" || r.temple === "grande" || r.temple === "gigante" ? r.temple : "gigante";
    const info = EGG_REWARDS[tier];
    return { n: Number(r.n), tier, label: info.label, rewardText: info.rewardText, finishedAt: r.finished_at };
  });
}

/**
 * Comprueba si en la racha actual corresponde abrir uno o más huevos misteriosos.
 * Entrega sus sobres y monedas de forma idempotente (nunca paga dos veces).
 */
export async function checkStreakEgg(userId: string) {
  const s = await streakOf(userId);
  if (s.current <= 0) return;
  const runStart = s.days[s.current - 1];
  const { hatched } = evaluateRun(userId, runStart, s.current, await firstEggRun(userId, runStart));
  if (!hatched.length) return;
  const have = new Set(
    ((await db.prepare("SELECT k FROM streak_temples WHERE user_id = ? AND run_start = ?").all(userId, runStart)) as { k: number }[]).map((r) => Number(r.k)),
  );
  for (const h of hatched) {
    if (!have.has(h.k)) await hatchEgg(userId, runStart, h.k, h.reward);
  }
}

async function hatchEgg(userId: string, runStart: string, k: number, reward: EggReward) {
  await tx(async () => {
    const n = Number(((await db.prepare("SELECT COUNT(*) AS n FROM streak_temples WHERE user_id = ?").get(userId)) as { n: number }).n);
    const ins = await db
      .prepare("INSERT INTO streak_temples (user_id, run_start, k, n, temple) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
      .run(userId, runStart, k, n, reward.tier);
    if (!Number(ins.changes)) return;
    const ref = `huevo:${runStart}:${k}`;
    const source = reward.gold ? "oro" : "huevo";
    const pack = db.prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING");
    for (let i = 1; i <= reward.packs; i++) await pack.run(randomUUID(), userId, source, `${ref}:${i}`);
    await db
      .prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'templo', ?, ?) ON CONFLICT DO NOTHING")
      .run(userId, reward.coins, ref, `${reward.label} #${n + 1} abierto`);
    await db
      .prepare("INSERT INTO game_notices (user_id, code, emoji, title, text, href) VALUES (?, ?, '🥚', ?, ?, '/juego/tienda') ON CONFLICT DO NOTHING")
      .run(
        userId,
        ref,
        `¡Se abrió un ${reward.label.toLowerCase()}!`,
        `Ha salido ${reward.rewardText}. Entra en la Tienda para abrir tu premio.`,
      );
  }, "u:" + userId);
}
