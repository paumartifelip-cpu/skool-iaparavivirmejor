"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/auth";
import { balanceOf } from "@/lib/rewards/coins";
import { db, tx } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";
import { limit } from "@/lib/auth/rate-limit";
import { grantPack, packDropsFor } from "@/lib/rewards/card-power";
import {
  FRAMES,
  SEASON_FRAMES,
  TIER_POINTS,
  type FrameId,
} from "@/lib/game/game-rules";
import { seasonState } from "@/lib/rewards/season";
import { claimGoal } from "@/lib/game/objectives";

/** Quien juega: con sesión y sin pasarse de velocidad (frena scripts que pulsan mil veces). */
const player = async () => {
  const u = await requireUser();
  await limit(u, "game");
  return u;
};



const ledger = db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, ?, ?, ?)");

// ---------- Pase de temporada ----------

async function claimTierImpl(k: number) {
  const user = await player();
  const st = await seasonState(user.id);
  if (!Number.isInteger(Number(k))) throw new UserError("Ese escalón no existe.");
  const t = st.tiers.find((x) => x.k === Number(k));
  if (!t) throw new UserError("Ese escalón no existe.");
  if (!t.reached) throw new UserError(`Aún no has llegado a este escalón: te faltan ${(t.k * TIER_POINTS) - st.points} puntos.`);
  if (t.claimed) throw new UserError("Este premio ya lo has recogido.");
  const r = t.reward;
  const ref = `${st.n}:${t.k}`;
  let drops: Awaited<ReturnType<typeof packDropsFor>> = [];
  let text = "";
  await tx(async () => {
        await db.prepare("INSERT INTO season_claims (user_id, season, tier) VALUES (?, ?, ?)").run(user.id, st.n, t.k);
        if (r.kind === "coins") {
          await ledger.run(user.id, r.amount, "season", ref, `Escalón ${t.k}`);
          text = `+${r.amount} monedas`;
        } else if (r.kind === "pack") {
          const ids = await grantPack(user.id, r.pack);
          if (ids.length) {
            drops = await packDropsFor(user.id, ids);
            text = `${r.label}: ${ids.length} copias para tus personajes`;
          } else {
            await ledger.run(user.id, 50, "season", ref, `Escalón ${t.k} (aún sin personajes)`);
            text = "+50 monedas (aún no tienes personajes para el sobre)";
          }
        } else if (r.kind === "frame") {
          await db.prepare("UPDATE users SET frame = ? WHERE id = ?").run(r.frame, user.id);
          text = `${FRAMES[r.frame].name} puesto en tu foto`;
        } else {
          await db.prepare("INSERT INTO user_cards (id, user_id, card_id) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").run(randomBytes(8).toString("hex"), user.id, st.card.id);
          text = `¡Tienes el personaje «${st.card.name}»!`;
        }
      });
  revalidatePath("/", "layout");
  return { text, drops, balance: await balanceOf(user.id) };
}

async function setFrameImpl(frame: string | null) {
  const user = await player();
  if (frame !== null && (typeof frame !== "string" || !Object.hasOwn(FRAMES, frame))) throw new UserError("Ese marco no existe.");
  if (frame) {
    // Los de bronce, plata y oro se ganan en el pase de temporada; los demás se compran en el mercado.
    const k = SEASON_FRAMES[frame as FrameId];
    const has = k
      ? await db.prepare("SELECT 1 FROM season_claims WHERE user_id = ? AND tier = ?").get(user.id, k)
      : await db.prepare("SELECT 1 FROM user_items WHERE user_id = ? AND item_id = ?").get(user.id, `frame:${frame}`);
    if (!has) throw new UserError("Aún no tienes ese marco.");
  }
  await db.prepare("UPDATE users SET frame = ? WHERE id = ?").run(frame, user.id);
  revalidatePath("/", "layout");
  return true;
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
export async function claimTier(...args: Parameters<typeof claimTierImpl>) {
  return guard(claimTierImpl, args);
}
export async function setFrame(...args: Parameters<typeof setFrameImpl>) {
  return guard(setFrameImpl, args);
}
export async function ackNotices(...args: Parameters<typeof ackNoticesImpl>) {
  return guard(ackNoticesImpl, args);
}
