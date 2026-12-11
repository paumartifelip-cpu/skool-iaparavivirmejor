"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/auth";
import { balanceOf, weekWindow } from "@/lib/rewards/coins";
import { db, tx } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";
import { ITEMS, priceOf, type Slot } from "@/lib/rewards/market-items";
import { ownedItems, SLOT_COLUMN } from "@/lib/rewards/market";
import { limit } from "@/lib/auth/rate-limit";
import { SBCS, sbcChecks, type Pick } from "@/lib/rewards/sbc-rules";
import { ABILITIES, GAME_CHAR, KIND_NAME } from "@/lib/game/vm-rules";

/**
 * Acciones de «tu carta», el mercado, los retos de plantilla y las recompensas de la semana.
 * Todo lo que llega del navegador se comprueba aquí: precios, copias y premios los decide el servidor.
 */

const player = async () => {
  const u = await requireUser();
  await limit(u, "game");
  return u;
};

const ledger = db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, ?, ?, ?)");
const today = () => new Date().toISOString().slice(0, 10);

// ---------- Mercado ----------

async function buyItemImpl(itemId: string) {
  const user = await player();
  const item = typeof itemId === "string" ? ITEMS.find((i) => i.id === itemId) : undefined;
  if (!item) throw new UserError("Ese artículo no existe.");
  if ((await ownedItems(user.id)).has(item.id)) throw new UserError("Ya lo tienes.");
  const price = priceOf(item, today());
  if (await balanceOf(user.id) < price) throw new UserError(`Te faltan monedas: cuesta ${price}.`);
  await tx(async () => {
        // Otra vez dentro de la fila del alumno: dos clics a la vez no pueden cobrar dos veces con el mismo saldo
        if ((await ownedItems(user.id)).has(item.id)) throw new UserError("Ya lo tienes.");
        if (await balanceOf(user.id) < price) throw new UserError(`Te faltan monedas: cuesta ${price}.`);
        await db.prepare("INSERT INTO user_items (user_id, item_id) VALUES (?, ?)").run(user.id, item.id);
        await ledger.run(user.id, -price, "market", item.id, item.name);
        // Lo que compras te lo pones al momento
        await db.prepare(`UPDATE users SET ${SLOT_COLUMN[item.slot]} = ? WHERE id = ?`).run(item.ref, user.id);
      }, "u:" + user.id);
  revalidatePath("/", "layout");
  return { balance: await balanceOf(user.id) };
}

async function equipItemImpl(slot: Slot, ref: string | null) {
  const user = await player();
  if (typeof slot !== "string" || !Object.hasOwn(SLOT_COLUMN, slot)) throw new UserError("Ese hueco no existe.");
  if (ref !== null) {
    if (typeof ref !== "string" || ref.length > 40) throw new UserError("Ese artículo no existe.");
    const id = `${slot}:${ref}`;
    // Los marcos de la temporada (bronce, plata, oro) se ponen desde la temporada
    if (!(await ownedItems(user.id)).has(id)) throw new UserError("Aún no lo tienes.");
  }
  await db.prepare(`UPDATE users SET ${SLOT_COLUMN[slot as Slot]} = ? WHERE id = ?`).run(ref, user.id);
  revalidatePath("/", "layout");
  return true;
}

// ---------- Retos de plantilla ----------

async function submitSbcImpl(sbcId: string, picks: Record<string, number>) {
  const user = await player();
  const sbc = typeof sbcId === "string" ? SBCS.find((s) => s.id === sbcId) : undefined;
  if (!sbc) throw new UserError("Ese reto no existe.");
  if (!picks || typeof picks !== "object" || Array.isArray(picks)) throw new UserError("Datos no válidos.");
  const entries = Object.keys(picks).filter((k) => Object.hasOwn(picks, k));
  if (entries.length === 0 || entries.length > 40) throw new UserError("Elige las copias que quieres entregar.");

  // Las fusiones se repiten sin límite: cada una lleva su propia marca
  const period = sbc.repeat === "week" ? weekWindow().key : sbc.repeat === "always" ? `f:${Date.now()}:${randomUUID().slice(0, 8)}` : "siempre";
  if (await db.prepare("SELECT 1 FROM sbc_claims WHERE user_id = ? AND sbc_id = ? AND period = ?").get(user.id, sbc.id, period))
    throw new UserError(sbc.repeat === "week" ? "Ya has hecho este reto esta semana. Vuelve el lunes." : "Ya has hecho este reto.");

  const info = db.prepare(
    `SELECT u.copies, k.rarity FROM user_cards u
     JOIN cards k ON k.id = u.card_id
     WHERE u.user_id = ? AND u.card_id = ? AND k.active = 1 AND k.course_id IS NULL`,
  );
  const list: Pick[] = [];
  for (const cardId of entries) {
    const n = picks[cardId];
    if (!Number.isInteger(n) || n < 1 || n > 99) throw new UserError("Número de copias no válido.");
    const g = GAME_CHAR[cardId];
    if (!g) throw new UserError("Solo valen personajes repetidos del juego.");
    const r = (await info.get(user.id, cardId)) as { copies: number; rarity: string } | undefined;
    if (!r) throw new UserError("Ese personaje no es tuyo.");
    if (r.copies < n) throw new UserError("No tienes tantas copias repetidas de ese personaje.");
    const kind = KIND_NAME[ABILITIES[g.ability].kind];
    list.push({ card_id: cardId, rarity: g.tier, family: kind, n });
  }
  const failed = sbcChecks(sbc, list).find((c) => !c.ok);
  if (failed) throw new UserError(`Aún no cumples el puzle: ${failed.text.toLowerCase()}.`);

  let coins = 0;
  let packs = 0;
  let gold = 0;
  let silver = 0;
  await tx(async () => {
    await db.prepare("INSERT INTO sbc_claims (user_id, sbc_id, period) VALUES (?, ?, ?)").run(user.id, sbc.id, period);
    const take = db.prepare("UPDATE user_cards SET copies = copies - ? WHERE user_id = ? AND card_id = ? AND copies >= ?");
    for (const p of list) {
      if (!(await take.run(p.n, user.id, p.card_id, p.n)).changes) throw new UserError("Tus copias han cambiado. Vuelve a intentarlo.");
    }
    const r = sbc.reward;
    const ref = `${sbc.id}:${period}`;
    if (r.coins) {
      coins = r.coins;
      await ledger.run(user.id, r.coins, "sbc", ref, `Puzle: ${sbc.name}`);
    }
    const give = db.prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING");
    if (r.packs) {
      packs = r.packs;
      for (let i = 1; i <= r.packs; i++) await give.run(randomUUID(), user.id, "sbc", `${ref}:p${i}`);
    }
    if (r.gold) {
      gold = r.gold;
      for (let i = 1; i <= r.gold; i++) await give.run(randomUUID(), user.id, "oro", `${ref}:g${i}`);
    }
    if (r.silver) {
      silver = r.silver;
      for (let i = 1; i <= r.silver; i++) await give.run(randomUUID(), user.id, "plata", `${ref}:s${i}`);
    }
  }, "u:" + user.id);
  revalidatePath("/", "layout");
  return { reward: sbc.reward, coins, packs, gold, silver, balance: await balanceOf(user.id) };
}

// ---------- Recompensas de la semana ----------

export async function buyItem(...args: Parameters<typeof buyItemImpl>) {
  return guard(buyItemImpl, args);
}
export async function equipItem(...args: Parameters<typeof equipItemImpl>) {
  return guard(equipItemImpl, args);
}
export async function submitSbc(...args: Parameters<typeof submitSbcImpl>) {
  return guard(submitSbcImpl, args);
}
