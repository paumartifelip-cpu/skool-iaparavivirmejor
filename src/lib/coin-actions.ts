"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireUser } from "./auth";
import { db } from "./db";
import { guard, UserError } from "./errors";
import { balanceOf, CHEST_ODDS, chestReadyAt, RESCUE_PRICE, rescueOffer } from "./coins";
import { collectMint, grantPack, LEVEL_COST, MAX_LEVEL, ownedCards, packDropsFor, packPrice, PACKS } from "./card-power";
import { requireFeature } from "./unlocks";

/** Abre el cofre gratis (uno cada 4 horas). Devuelve qué cofre ha salido y cuántas monedas da. */
async function openFreeChestImpl() {
  const user = await requireUser();
  if (chestReadyAt(user.id)) throw new UserError("Tu cofre aún se está cargando.");
  let roll = randomInt(100);
  const tier = CHEST_ODDS.find((t) => (roll -= t.pct) < 0) ?? CHEST_ODDS[0];
  const coins = tier.min + randomInt(tier.max - tier.min + 1);
  db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'free_chest', ?, ?)").run(
    user.id,
    coins,
    new Date().toISOString(),
    tier.name,
  );
  revalidatePath("/", "layout");
  return { coins, tier: tier.name, emoji: tier.emoji, rare: tier.pct <= 7, balance: balanceOf(user.id) };
}

/** Tienda: rescate de racha. Rellena el día que te saltaste. */
async function buyRescueImpl() {
  const user = await requireUser();
  const offer = rescueOffer(user.id);
  if (!offer) throw new UserError("Ahora mismo no tienes ninguna racha que rescatar.");
  if (balanceOf(user.id) < RESCUE_PRICE) throw new UserError(`Te faltan monedas: cuesta ${RESCUE_PRICE} monedas.`);
  db.exec("BEGIN");
  try {
    db.prepare("INSERT OR IGNORE INTO user_days (user_id, day) VALUES (?, ?)").run(user.id, offer.day);
    db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'buy_rescue', ?, ?)").run(
      user.id,
      -RESCUE_PRICE,
      offer.day,
      `Racha de ${offer.streak} días`,
    );
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  revalidatePath("/", "layout");
  return { streak: offer.streak };
}

function tx<T>(fn: () => T): T {
  db.exec("BEGIN");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

export type { PackDrop } from "./card-power";

/** Compra un sobre: copias al azar de cromos que ya tienes. */
async function buyPackImpl(packId: string) {
  const user = await requireUser();
  const pack = PACKS.find((p) => p.id === packId);
  if (!pack) throw new UserError("Ese sobre no existe.");
  requireFeature(user, "sobres");
  const owned = ownedCards(user.id);
  if (!owned.length) throw new UserError("Primero consigue tu primer cromo terminando un curso.");
  const price = packPrice(pack);
  if (balanceOf(user.id) < price) throw new UserError(`Te faltan monedas: este sobre cuesta ${price}.`);
  const ids = tx(() => {
    db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'buy_pack', ?, ?)").run(
      user.id,
      -price,
      `${Date.now()}-${randomInt(1e9)}`,
      pack.name,
    );
    return grantPack(user.id, pack.id);
  });
  revalidatePath("/", "layout");
  return { drops: packDropsFor(user.id, ids), balance: balanceOf(user.id) };
}

/** Sube un cromo de nivel gastando copias y monedas. */
async function upgradeCardImpl(cardId: string) {
  const user = await requireUser();
  const row = db.prepare("SELECT level, copies FROM user_cards WHERE user_id = ? AND card_id = ?").get(user.id, String(cardId)) as
    | { level: number; copies: number }
    | undefined;
  if (!row) throw new UserError("Aún no tienes este cromo.");
  requireFeature(user, "sobres");
  if (row.level >= MAX_LEVEL) throw new UserError("Este cromo ya está al nivel máximo.");
  const cost = LEVEL_COST[row.level];
  if (row.copies < cost.copies) throw new UserError(`Te faltan copias: necesitas ${cost.copies}.`);
  if (balanceOf(user.id) < cost.coins) throw new UserError(`Te faltan monedas: necesitas ${cost.coins}.`);
  tx(() => {
    collectMint(user.id); // lo producido hasta ahora se cobra con el nivel de antes
    db.prepare("UPDATE user_cards SET level = level + 1, copies = copies - ? WHERE user_id = ? AND card_id = ?").run(
      cost.copies,
      user.id,
      String(cardId),
    );
    db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'upgrade', ?, ?)").run(
      user.id,
      -cost.coins,
      `${cardId}:${row.level + 1}`,
      `Nivel ${row.level + 1}`,
    );
  });
  revalidatePath("/", "layout");
  return { level: row.level + 1, copies: row.copies - cost.copies, balance: balanceOf(user.id) };
}

/** Recoge las monedas que han producido tus cromos. */
async function collectCoinsImpl() {
  const user = await requireUser();
  const coins = collectMint(user.id);
  if (!coins) throw new UserError("Tus cromos aún no han producido ninguna moneda entera. Vuelve en un rato.");
  revalidatePath("/", "layout");
  return { coins };
}

export async function buyPack(...args: Parameters<typeof buyPackImpl>) {
  return guard(buyPackImpl, args);
}
export async function upgradeCard(...args: Parameters<typeof upgradeCardImpl>) {
  return guard(upgradeCardImpl, args);
}
export async function collectCoins(...args: Parameters<typeof collectCoinsImpl>) {
  return guard(collectCoinsImpl, args);
}
export async function openFreeChest(...args: Parameters<typeof openFreeChestImpl>) {
  return guard(openFreeChestImpl, args);
}
export async function buyRescue(...args: Parameters<typeof buyRescueImpl>) {
  return guard(buyRescueImpl, args);
}
