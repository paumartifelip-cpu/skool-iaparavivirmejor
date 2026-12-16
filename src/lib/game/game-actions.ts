"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/auth";
import { balanceOf } from "@/lib/rewards/coins";
import { db } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";
import { limit } from "@/lib/auth/rate-limit";
import { claimLevels } from "@/lib/game/passport";
import { claimGoal } from "@/lib/game/objectives";

/** Quien juega: con sesión y sin pasarse de velocidad (frena scripts que pulsan mil veces). */
const player = async () => {
  const u = await requireUser();
  await limit(u, "game");
  return u;
};




// ---------- Pasaporte ----------

/** Recoge el premio de un nivel del pasaporte, o todos los que tengas listos («todos»). */
async function claimLevelImpl(level: number | "todos") {
  const user = await player();
  if (level !== "todos" && !Number.isInteger(level)) throw new UserError("Ese nivel no existe.");
  const got = await claimLevels(user, level);
  revalidatePath("/", "layout");
  return { got, balance: await balanceOf(user.id) };
}

// ---------- Avisos ----------

async function ackNoticesImpl() {
  const user = await player();
  await db.prepare("UPDATE game_notices SET seen_at = datetime('now') WHERE user_id = ? AND seen_at IS NULL").run(user.id);
  return true;
}

/** Primeros pasos: reclamar el premio del objetivo que toca (y abrir lo que trae). */
async function claimObjectiveImpl(goal: string) {
  const user = await player();
  const r = await claimGoal(user.id, goal);
  revalidatePath("/", "layout");
  return r;
}

export async function claimObjective(...args: Parameters<typeof claimObjectiveImpl>) {
  return guard(claimObjectiveImpl, args);
}
export async function claimLevel(...args: Parameters<typeof claimLevelImpl>) {
  return guard(claimLevelImpl, args);
}
export async function ackNotices(...args: Parameters<typeof ackNoticesImpl>) {
  return guard(ackNoticesImpl, args);
}
