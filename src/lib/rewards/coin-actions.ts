"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/auth";
import { db, tx } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";
import { limit } from "@/lib/auth/rate-limit";
import { balanceOf, CHEST_ODDS, chestReadyAt, RESCUE_PRICE, rescueOffer } from "@/lib/rewards/coins";

/** Quien juega: con sesión y sin pasarse de velocidad (frena scripts que pulsan mil veces). */
const player = async () => {
  const u = await requireUser();
  await limit(u, "game");
  return u;
};


/** Abre el cofre gratis (uno cada 4 horas). Devuelve qué cofre ha salido y cuántas monedas da. */
async function openFreeChestImpl() {
  const user = await player();
  if (await chestReadyAt(user.id)) throw new UserError("Tu cofre aún se está cargando.");
  let roll = randomInt(100);
  const tier = CHEST_ODDS.find((t) => (roll -= t.pct) < 0) ?? CHEST_ODDS[0];
  const coins = tier.min + randomInt(tier.max - tier.min + 1);
  await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'free_chest', ?, ?)").run(
        user.id,
        coins,
        new Date().toISOString(),
        tier.name,
      );
  revalidatePath("/", "layout");
  return { coins, tier: tier.name, emoji: tier.emoji, rare: tier.pct <= 7, balance: await balanceOf(user.id) };
}

/** Tienda: rescate de racha. Rellena el día que te saltaste. */
async function buyRescueImpl() {
  const user = await player();
  const offer = await rescueOffer(user.id);
  if (!offer) throw new UserError("Ahora mismo no tienes ninguna racha que rescatar.");
  if (await balanceOf(user.id) < RESCUE_PRICE) throw new UserError(`Te faltan monedas: cuesta ${RESCUE_PRICE} monedas.`);
  await tx(async () => {
        await db.prepare("INSERT INTO user_days (user_id, day) VALUES (?, ?) ON CONFLICT DO NOTHING").run(user.id, offer.day);
        await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'buy_rescue', ?, ?)").run(
                user.id,
                -RESCUE_PRICE,
                offer.day,
                `Racha de ${offer.streak} días`,
              );
      });
  revalidatePath("/", "layout");
  return { streak: offer.streak };
}


export type { PackDrop } from "@/lib/rewards/card-power";

/** Compra un sobre: copias al azar de cromos que ya tienes. */
export async function openFreeChest(...args: Parameters<typeof openFreeChestImpl>) {
  return guard(openFreeChestImpl, args);
}
export async function buyRescue(...args: Parameters<typeof buyRescueImpl>) {
  return guard(buyRescueImpl, args);
}
