"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/auth";
import { db, tx } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";
import { limit } from "@/lib/auth/rate-limit";
import { balanceOf, CHEST_PRIZES, type ChestPrize, chestReadyAt, RESCUE_PRICE, rescueOffer } from "@/lib/rewards/coins";
import { givePack, MAX_PROTECTORS } from "@/lib/game/vm-cards";
import { addExtra, teamOf } from "@/lib/game/vm";

/** Quien juega: con sesión y sin pasarse de velocidad (frena scripts que pulsan mil veces). */
const player = async () => {
  const u = await requireUser();
  await limit(u, "game");
  return u;
};


export type ChestResult = {
  kind: ChestPrize;
  /** Monedas ganadas (las del premio, o las que te damos si el protector ya no cabe). */
  coins: number;
};

/** Abre el cofre gratis (uno cada CHEST_HOURS horas): monedas, un ataque extra para hoy, un protector o, a veces, un sobre. */
async function openFreeChestImpl(): Promise<ChestResult> {
  const user = await player();
  const result = await tx(async () => {
    if (await chestReadyAt(user.id)) throw new UserError("Tu cofre aún se está cargando.");
    let roll = randomInt(100);
    let prize: (typeof CHEST_PRIZES)[number] = CHEST_PRIZES.find((t) => (roll -= t.pct) < 0) ?? CHEST_PRIZES[0];
    // Sin equipo no hay mapa ni racha de juego: entonces, monedas
    if ((prize.kind === "ataque" || prize.kind === "protector") && !(await teamOf(user.id))) prize = CHEST_PRIZES[0];
    const ref = new Date().toISOString();
    let coins = prize.kind === "monedas" ? prize.min + randomInt(prize.max - prize.min + 1) : 0;
    if (prize.kind === "protector") {
      const up = await db.prepare("UPDATE vm_members SET protectors = protectors + 1 WHERE user_id = ? AND protectors < ?").run(user.id, MAX_PROTECTORS);
      if (!Number(up.changes)) coins = 15;
    }
    // La fila del cofre marca cuándo se abrió (el siguiente, en 4 horas); con 0 monedas si el premio es otra cosa
    await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'free_chest', ?, ?)").run(user.id, coins, ref, `Cofre: ${prize.name}`);
    if (prize.kind === "sobre") await givePack(user.id, "cofre", ref);
    if (prize.kind === "ataque") await addExtra(user.id, "won", 1);
    return { kind: prize.kind, coins };
  }, "u:" + user.id);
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
        // Otra vez dentro de la fila del alumno: dos clics a la vez no pueden cobrar dos veces con el mismo saldo
        if (await balanceOf(user.id) < RESCUE_PRICE) throw new UserError(`Te faltan monedas: cuesta ${RESCUE_PRICE} monedas.`);
        const filled = await db.prepare("INSERT INTO user_days (user_id, day) VALUES (?, ?) ON CONFLICT DO NOTHING").run(user.id, offer.day);
        // Si ese día ya estaba (otro clic, o un protector lo acaba de cubrir), no se cobra nada
        if (!filled.changes) throw new UserError("Tu racha ya está a salvo: no hace falta rescatarla.");
        await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'buy_rescue', ?, ?)").run(
                user.id,
                -RESCUE_PRICE,
                offer.day,
                `Racha de ${offer.streak} días`,
              );
      }, "u:" + user.id);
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
