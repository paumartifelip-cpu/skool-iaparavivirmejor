"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/auth";
import { db, tx } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";
import { limit } from "@/lib/auth/rate-limit";
import { balanceOf, CHEST_PRIZES, type ChestPrize, chestReadyAt, RESCUE_PRICE, rescueOffer } from "@/lib/rewards/coins";
import { characterNow, givePack } from "@/lib/game/vm-cards";

/** Quien juega: con sesión y sin pasarse de velocidad (frena scripts que pulsan mil veces). */
const player = async () => {
  const u = await requireUser();
  await limit(u, "game");
  return u;
};


export type ChestResult = {
  kind: ChestPrize;
  /** Monedas ganadas (las del premio, o las de un personaje repetido). */
  coins: number;
  /** El personaje que ha salido, si ha salido uno. */
  card?: { name: string; image: string | null; tier: string; ability: string; text: string; repeat: boolean };
};

/** Abre el cofre gratis (uno cada 4 horas): salen monedas, un sobre o un personaje. */
async function openFreeChestImpl(): Promise<ChestResult> {
  const user = await player();
  const result = await tx(async () => {
    if (await chestReadyAt(user.id)) throw new UserError("Tu cofre aún se está cargando.");
    let roll = randomInt(100);
    const prize = CHEST_PRIZES.find((t) => (roll -= t.pct) < 0) ?? CHEST_PRIZES[0];
    const ref = new Date().toISOString();
    const coins = prize.kind === "monedas" ? prize.min + randomInt(prize.max - prize.min + 1) : 0;
    // La fila del cofre marca cuándo se abrió (el siguiente, en 4 horas); con 0 monedas si el premio es otra cosa
    await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'free_chest', ?, ?)").run(user.id, coins, ref, `Cofre: ${prize.name}`);
    if (prize.kind === "sobre") await givePack(user.id, "cofre", ref);
    if (prize.kind === "personaje") {
      const d = await characterNow(user.id);
      return { kind: prize.kind, coins: d.coins ?? 0, card: { ...d.card, tier: d.tier, repeat: d.repeat } };
    }
    return { kind: prize.kind, coins };
  });
  revalidatePath("/", "layout");
  return result;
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
