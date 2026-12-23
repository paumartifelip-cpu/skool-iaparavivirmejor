"use server";

import { DAILY_CHEST } from "@/lib/rewards/earn-rules";
import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { getCurrentUser } from "@/lib/auth/auth";
import { guard, UserError } from "@/lib/core/errors";
import { limit } from "@/lib/auth/rate-limit";
import { requireUnlockIfPlaying } from "@/lib/game/vm";
import { dailyState, weeklyState } from "@/lib/rewards/quests";
import { ACHIEVEMENTS, EGG_CODES, grantAchievement } from "@/lib/rewards/achievements";

/** Quien juega: con sesión y sin pasarse de velocidad (frena scripts que pulsan mil veces). */
const player = async () => {
  const u = await requireUser();
  await limit(u, "game");
  return u;
};


/** Abre el cofre del día (si las 3 misiones están hechas). Devuelve el XP que tocaba. */
async function openChestImpl() {
  const user = await player();
  await requireUnlockIfPlaying(user, "hoy");
  const s = await dailyState(user.id);
  if (s.claimedXp !== null) return { xp: s.claimedXp, already: true };
  if (!s.complete) throw new UserError("Aún te faltan misiones de hoy.");
  // Cofre sorpresa: casi siempre 5–12 monedas, a veces un premio gordo (earn-rules.ts)
  const roll = randomInt(100);
  const C = DAILY_CHEST;
  const xp = roll < C.bigPct ? C.big : roll < C.bigPct + C.midPct ? C.mid : C.min + randomInt(C.max - C.min + 1);
  const put = await db.prepare("INSERT INTO rewards (user_id, kind, period, xp) VALUES (?, 'daily', ?, ?) ON CONFLICT DO NOTHING").run(user.id, s.day, xp);
  // Dos toques a la vez: el segundo enseña lo que de verdad tocó, no otro número
  if (!put.changes) return { xp: (await dailyState(user.id)).claimedXp ?? xp, already: true };
  revalidatePath("/", "layout");
  return { xp, already: false };
}

async function claimWeeklyImpl() {
  const user = await player();
  await requireUnlockIfPlaying(user, "hoy");
  const s = await weeklyState(user.id);
  if (s.claimedXp !== null) return { xp: s.claimedXp, already: true };
  if (s.quest.done < s.quest.goal) throw new UserError("El reto de esta semana aún no está completo.");
  await db.prepare("INSERT INTO rewards (user_id, kind, period, xp) VALUES (?, 'weekly', ?, ?) ON CONFLICT DO NOTHING").run(user.id, s.week, s.reward);
  revalidatePath("/", "layout");
  return { xp: s.reward, already: false };
}

/** ¿Es ahora 11:11, 3:33, martes 13 o 14 de marzo en algún lugar del mundo? (husos de −12 h a +14 h, en saltos de 15 min) */
function eggTimeOk(code: string, now: Date): boolean {
  const checks: Record<string, (d: Date) => boolean> = {
    "once-once": (d) => d.getUTCHours() === 11 && d.getUTCMinutes() === 11,
    "hora-bruja": (d) => d.getUTCHours() === 3 && d.getUTCMinutes() === 33,
    "martes-13": (d) => d.getUTCDay() === 2 && d.getUTCDate() === 13,
    "dia-pi": (d) => d.getUTCMonth() === 2 && d.getUTCDate() === 14,
  };
  const ok = checks[code];
  if (!ok) return true;
  for (let q = -48; q <= 56; q++)
    for (const slack of [-60e3, 0, 60e3]) if (ok(new Date(now.getTime() + q * 15 * 60e3 + slack))) return true;
  return false;
}

/** Huevo de pascua descubierto en el navegador: da su logro secreto (una sola vez). */
async function foundEggImpl(code: string) {
  // Sin sesión (por ejemplo, en la página de error) no hay logro, pero tampoco se manda a iniciar sesión.
  if (!(await getCurrentUser())) return { isNew: false };
  const user = await player();
  if (typeof code !== "string" || !EGG_CODES.has(code)) return { isNew: false };
  // Los de hora o fecha se comprueban aquí: tiene que ser verdad en algún huso horario del mundo (no vale con pedirlo)
  if (!eggTimeOk(code, new Date())) return { isNew: false };
  const a = ACHIEVEMENTS.find((x) => x.code === code)!;
  const isNew = await grantAchievement(user.id, a);
  if (isNew) revalidatePath("/", "layout");
  return { isNew };
}

export async function foundEgg(...args: Parameters<typeof foundEggImpl>) {
  return guard(foundEggImpl, args);
}
export async function openChest(...args: Parameters<typeof openChestImpl>) {
  return guard(openChestImpl, args);
}
export async function claimWeekly(...args: Parameters<typeof claimWeeklyImpl>) {
  return guard(claimWeeklyImpl, args);
}
