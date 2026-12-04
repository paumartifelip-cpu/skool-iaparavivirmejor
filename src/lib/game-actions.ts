"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireUser } from "./auth";
import { balanceOf, weekWindow } from "./coins";
import { db, tx } from "./db";
import { guard, UserError } from "./errors";
import { limit } from "./rate-limit";
import { grantPack, packDropsFor } from "./card-power";
import { collectMint } from "./card-power";
import { buildingLevel } from "./city";
import { claimTodayRoll, rerollToday, shieldedToday, type Hit } from "./game";
import {
  BUILDING_COST,
  BUILDINGS,
  FRAMES,
  GANG_EMOJIS,
  SEASON_FRAMES,
  GANG_MAX,
  seasonAt,
  TIER_POINTS,
  type BuildingId,
  type FrameId,
} from "./game-rules";
import { gangIdOf, gangRewardClaimed, getGang } from "./gangs";
import { seasonState } from "./season";
import { eventAt, FOCO_TAKE, PIQUES, type PiqueKind } from "./game-rules";
import { requireFeature } from "./unlocks";
import { getPique, inspectionPreview, leagueMates, piquesLeft, tradeOptions } from "./pique";

/** Quien juega: con sesión y sin pasarse de velocidad (frena scripts que pulsan mil veces). */
const player = async () => {
  const u = await requireUser();
  limit(u, "game");
  return u;
};



const ledger = db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, ?, ?, ?)");
const nameOf = (id: string) => (db.prepare("SELECT name FROM users WHERE id = ?").get(id) as { name: string } | undefined)?.name;

// ---------- La tirada ----------

async function seeRollImpl() {
  const user = await player();
  const r = claimTodayRoll(user.id);
  revalidatePath("/", "layout");
  return {
    d1: r.roll.d1,
    d2: r.roll.d2,
    sum: r.roll.sum,
    total: r.total,
    consolation: r.consolation,
    already: r.already,
    hits: r.hits.map(toHit),
    balance: balanceOf(user.id),
  };
}

const toHit = (h: Hit) => ({
  id: h.id,
  name: h.name,
  image: h.image,
  focus: h.focus,
  rarity: h.rarity,
  level: h.level,
  holo: h.holo,
  mult: h.mult,
  pay: h.pay,
  single: h.single,
  event: h.event,
});

/** Casino: repite tu tirada con tus dados. */
async function rerollImpl() {
  const user = await player();
  requireFeature(user, "ciudad");
  const r = rerollToday(user.id);
  revalidatePath("/", "layout");
  return { d1: r.d1, d2: r.d2, sum: r.sum, total: r.total, extra: r.extra, before: r.before, hits: r.hits.map(toHit) };
}

// ---------- Tu ciudad ----------

async function buildImpl(building: string) {
  const user = await player();
  requireFeature(user, "ciudad");
  // Object.hasOwn: que «toString», «constructor»… no cuenten como edificios
  const b = typeof building === "string" && Object.hasOwn(BUILDINGS, building) ? BUILDINGS[building as BuildingId] : null;
  if (!b) throw new UserError("Ese edificio no existe.");
  const level = buildingLevel(user.id, building as BuildingId);
  if (level >= BUILDING_COST.length) throw new UserError(`${b.name} ya está al nivel máximo.`);
  const cost = BUILDING_COST[level];
  if (balanceOf(user.id) < cost) throw new UserError(`Te faltan monedas: cuesta ${cost}.`);
  const season = seasonAt().n;
  tx(() => {
    if (building === "fabrica") collectMint(user.id); // lo producido hasta ahora se cobra con la fábrica de antes
    db.prepare(
      "INSERT INTO city (user_id, season, building, level) VALUES (?, ?, ?, 1) ON CONFLICT (user_id, season, building) DO UPDATE SET level = level + 1",
    ).run(user.id, season, building);
    ledger.run(user.id, -cost, "build", `${season}:${building}:${level + 1}`, `${b.name} nivel ${level + 1}`);
  });
  revalidatePath("/", "layout");
  return { level: level + 1, balance: balanceOf(user.id) };
}

// ---------- Pase de temporada ----------

async function claimTierImpl(k: number) {
  const user = await player();
  const st = seasonState(user.id);
  if (!Number.isInteger(Number(k))) throw new UserError("Ese escalón no existe.");
  const t = st.tiers.find((x) => x.k === Number(k));
  if (!t) throw new UserError("Ese escalón no existe.");
  if (!t.reached) throw new UserError(`Aún no has llegado a este escalón: te faltan ${(t.k * TIER_POINTS) - st.points} puntos.`);
  if (t.claimed) throw new UserError("Este premio ya lo has recogido.");
  const r = t.reward;
  const ref = `${st.n}:${t.k}`;
  let drops: ReturnType<typeof packDropsFor> = [];
  let text = "";
  tx(() => {
    db.prepare("INSERT INTO season_claims (user_id, season, tier) VALUES (?, ?, ?)").run(user.id, st.n, t.k);
    if (r.kind === "coins") {
      ledger.run(user.id, r.amount, "season", ref, `Escalón ${t.k}`);
      text = `+${r.amount} monedas`;
    } else if (r.kind === "pack") {
      const ids = grantPack(user.id, r.pack);
      if (ids.length) {
        drops = packDropsFor(user.id, ids);
        text = `${r.label}: ${ids.length} copias para tus cromos`;
      } else {
        ledger.run(user.id, 50, "season", ref, `Escalón ${t.k} (aún sin cromos)`);
        text = "+50 monedas (aún no tienes cromos para el sobre)";
      }
    } else if (r.kind === "frame") {
      db.prepare("UPDATE users SET frame = ? WHERE id = ?").run(r.frame, user.id);
      text = `${FRAMES[r.frame].name} puesto en tu foto`;
    } else {
      db.prepare("INSERT OR IGNORE INTO user_cards (id, user_id, card_id) VALUES (?, ?, ?)").run(randomBytes(8).toString("hex"), user.id, st.card.id);
      text = `¡Tienes el cromo «${st.card.name}»!`;
    }
  });
  revalidatePath("/", "layout");
  return { text, drops, balance: balanceOf(user.id) };
}

async function setFrameImpl(frame: string | null) {
  const user = await player();
  if (frame !== null && (typeof frame !== "string" || !Object.hasOwn(FRAMES, frame))) throw new UserError("Ese marco no existe.");
  if (frame) {
    // Los de bronce, plata y oro se ganan en el pase de temporada; los demás se compran en el mercado.
    const k = SEASON_FRAMES[frame as FrameId];
    const has = k
      ? db.prepare("SELECT 1 FROM season_claims WHERE user_id = ? AND tier = ?").get(user.id, k)
      : db.prepare("SELECT 1 FROM user_items WHERE user_id = ? AND item_id = ?").get(user.id, `frame:${frame}`);
    if (!has) throw new UserError("Aún no tienes ese marco.");
  }
  db.prepare("UPDATE users SET frame = ? WHERE id = ?").run(frame, user.id);
  revalidatePath("/", "layout");
  return true;
}

// ---------- Pandillas ----------

const cleanName = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, 30);

async function createGangImpl(input: { name: string; emoji: string }) {
  const user = await player();
  if (!input || typeof input !== "object") throw new UserError("Datos no válidos.");
  requireFeature(user, "pandillas");
  if (gangIdOf(user.id)) throw new UserError("Ya estás en una pandilla. Sal de ella para crear otra.");
  const name = cleanName(input.name);
  if (name.length < 3) throw new UserError("Ponle un nombre de al menos 3 letras.");
  if (db.prepare("SELECT 1 FROM gangs WHERE lower(name) = lower(?)").get(name)) throw new UserError("Ya hay una pandilla con ese nombre.");
  if (/[<>{}\\]|https?:/i.test(name)) throw new UserError("El nombre solo puede llevar letras, números y emojis.");
  const emoji = GANG_EMOJIS.includes(input.emoji) ? input.emoji : GANG_EMOJIS[0];
  const id = randomBytes(8).toString("hex");
  tx(() => {
    db.prepare("INSERT INTO gangs (id, name, emoji, owner_id) VALUES (?, ?, ?, ?)").run(id, name, emoji, user.id);
    db.prepare("INSERT INTO gang_members (user_id, gang_id) VALUES (?, ?)").run(user.id, id);
  });
  revalidatePath("/", "layout");
  return { id };
}

async function joinGangImpl(gangId: string) {
  const user = await player();
  requireFeature(user, "pandillas");
  if (gangIdOf(user.id)) throw new UserError("Ya estás en una pandilla. Sal de ella para unirte a otra.");
  if (typeof gangId !== "string" || gangId.length > 64) throw new UserError("Esa pandilla ya no existe.");
  const g = getGang(gangId);
  if (!g) throw new UserError("Esa pandilla ya no existe.");
  if (g.members.length >= GANG_MAX) throw new UserError(`${g.name} ya está llena (${GANG_MAX} miembros).`);
  db.prepare("INSERT INTO gang_members (user_id, gang_id) VALUES (?, ?)").run(user.id, g.id);
  revalidatePath("/", "layout");
  return { name: g.name };
}

async function leaveGangImpl() {
  const user = await player();
  const id = gangIdOf(user.id);
  if (!id) throw new UserError("No estás en ninguna pandilla.");
  tx(() => {
    db.prepare("DELETE FROM gang_members WHERE user_id = ?").run(user.id);
    const left = db.prepare("SELECT user_id FROM gang_members WHERE gang_id = ? ORDER BY joined_at LIMIT 1").get(id) as
      | { user_id: string }
      | undefined;
    // Si era el último, la pandilla desaparece; si era quien la creó, pasa al siguiente que entró.
    if (!left) db.prepare("DELETE FROM gangs WHERE id = ?").run(id);
    else db.prepare("UPDATE gangs SET owner_id = ? WHERE id = ? AND owner_id = ?").run(left.user_id, id, user.id);
  });
  revalidatePath("/", "layout");
  return true;
}

async function claimGangRewardImpl() {
  const user = await player();
  const id = gangIdOf(user.id);
  if (!id) throw new UserError("No estás en ninguna pandilla.");
  const g = getGang(id)!;
  if (g.lessons < g.goal) throw new UserError(`Aún os faltan ${g.goal - g.lessons} lecciones para el reto.`);
  const week = weekWindow().key;
  if (gangRewardClaimed(user.id, week)) throw new UserError("Ya has recogido el premio de esta semana.");
  let drops: ReturnType<typeof packDropsFor> = [];
  tx(() => {
    db.prepare("INSERT INTO gang_claims (user_id, week) VALUES (?, ?)").run(user.id, week);
    const ids = grantPack(user.id, "normal");
    if (ids.length) drops = packDropsFor(user.id, ids);
    else ledger.run(user.id, 30, "pandilla", `reto:${week}`, "Reto de pandilla");
  });
  revalidatePath("/", "layout");
  return { drops, text: drops.length ? `Sobre del reto: ${drops.length} copias para tus cromos` : "+30 monedas (aún no tienes cromos para el sobre)" };
}

// ---------- Avisos ----------

async function ackNoticesImpl() {
  const user = await player();
  db.prepare("UPDATE game_notices SET seen_at = datetime('now') WHERE user_id = ? AND seen_at IS NULL").run(user.id);
  return true;
}

// ---------- Las cartas de pique ----------

type PiqueInput = { kind: PiqueKind; targetId?: string; give?: string; take?: string; revengeOf?: string };

async function playPiqueImpl(input: PiqueInput) {
  const user = await player();
  if (!input || typeof input !== "object") throw new UserError("Datos no válidos.");
  const card = typeof input.kind === "string" && Object.hasOwn(PIQUES, input.kind) ? PIQUES[input.kind] : null;
  if (!card) throw new UserError("Esa carta no existe.");
  requireFeature(user, "piques");
  if (eventAt().code === "paz") throw new UserError("Es la Semana de la paz 🕊️: esta semana no hay piques. ¡El lunes vuelven!");

  // ¿Es una devolución? (un Foco mediático contra quien te la hizo, no gasta tu carta de la semana)
  let revengeOf: string | null = null;
  if (input.revengeOf) {
    const p = getPique(input.revengeOf);
    if (!p || p.target_id !== user.id) throw new UserError("No encuentro ese pique.");
    if (p.revenged) throw new UserError("Esa ya se la has devuelto.");
    if (Date.parse(p.created_at.replace(" ", "T") + "Z") < Date.now() - 7 * 864e5)
      throw new UserError("Solo puedes devolverla durante 7 días.");
    if (input.kind !== "foco" || input.targetId !== p.actor_id) throw new UserError("La devolución es un Foco mediático a quien te la hizo.");
    revengeOf = p.id;
  } else if (piquesLeft(user.id) <= 0) {
    throw new UserError("Ya has usado tus cartas de esta semana. El lunes tienes más.");
  }
  if (balanceOf(user.id) < card.price) throw new UserError(`Te faltan monedas: esta carta cuesta ${card.price}.`);

  const id = randomBytes(8).toString("hex");
  const log = db.prepare(
    "INSERT INTO pique_log (id, kind, actor_id, target_id, amount, detail, revenge_of) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  const pay = () => ledger.run(user.id, -card.price, "pique_cost", id, card.name);

  let result: { targetName: string; amount: number; detail: string };

  if (input.kind === "foco") {
    const target = input.targetId;
    if (!target || target === user.id || !nameOf(target)) throw new UserError("Elige a un miembro.");
    if (shieldedToday(target)) throw new UserError(`${nameOf(target)} ha aprendido hoy y tiene escudo 🛡️. Prueba mañana.`);
    const take = Math.min(FOCO_TAKE, Math.max(0, balanceOf(target)));
    if (take <= 0) throw new UserError(`${nameOf(target)} no tiene monedas en el monedero.`);
    tx(() => {
      pay();
      ledger.run(target, -take, "pique", id, `${card.name} de ${user.name}`);
      ledger.run(user.id, take, "pique", id, `${card.name} a ${nameOf(target)}`);
      log.run(id, "foco", user.id, target, take, "", revengeOf);
    });
    result = { targetName: nameOf(target)!, amount: take, detail: "" };
  } else if (input.kind === "inspeccion") {
    const prev = inspectionPreview(user.id);
    if (!prev.target) throw new UserError("Ahora mismo no hay nadie en tu liga con monedas para inspeccionar.");
    const target = prev.target;
    // Se reparte entre todos los de la liga menos el inspeccionado (tú incluido). Si no llega para todos, empiezas tú.
    const others = leagueMates(user.id).ids.filter((x) => x !== target.id);
    const rest = [user.id, ...others.filter((x) => x !== user.id)];
    const share = Math.floor(target.take / rest.length);
    const extra = target.take - share * rest.length;
    tx(() => {
      pay();
      ledger.run(target.id, -target.take, "pique", id, `Inspección de ${user.name}`);
      rest.forEach((uid, i) => {
        const amount = share + (i < extra ? 1 : 0);
        if (amount > 0) ledger.run(uid, amount, "pique", id, `Inspección a ${target.name}`);
      });
      log.run(id, "inspeccion", user.id, target.id, target.take, `Repartido entre ${rest.length}`, null);
    });
    result = { targetName: target.name, amount: target.take, detail: `Repartido entre ${rest.length}` };
  } else {
    const target = input.targetId;
    if (!target || target === user.id || !nameOf(target)) throw new UserError("Elige a un miembro.");
    if (shieldedToday(target)) throw new UserError(`${nameOf(target)} ha aprendido hoy y tiene escudo 🛡️. Prueba mañana.`);
    const opts = tradeOptions(user.id, target);
    const give = opts.give.find((o) => o.id === input.give);
    const take = opts.take.find((o) => o.id === input.take);
    if (!give || !take) throw new UserError("Elige qué copia das y qué copia te llevas.");
    if (give.id === take.id) throw new UserError("Tienes que cambiar cromos distintos.");
    const move = db.prepare("UPDATE user_cards SET copies = copies + ? WHERE user_id = ? AND card_id = ?");
    tx(() => {
      pay();
      move.run(-1, user.id, give.id);
      move.run(1, target, give.id);
      move.run(-1, target, take.id);
      move.run(1, user.id, take.id);
      log.run(id, "trato", user.id, target, 0, `${give.name} ⇄ ${take.name}`, null);
    });
    result = { targetName: nameOf(target)!, amount: 0, detail: `${give.name} ⇄ ${take.name}` };
  }

  revalidatePath("/", "layout");
  return { kind: input.kind, ...result, balance: balanceOf(user.id) };
}

async function tradeChoicesImpl(targetId: string) {
  const user = await player();
  if (!nameOf(targetId)) throw new UserError("No encuentro a ese miembro.");
  return tradeOptions(user.id, targetId);
}

async function markPiquesSeenImpl() {
  const user = await player();
  db.prepare("UPDATE pique_log SET seen_at = datetime('now') WHERE target_id = ? AND seen_at IS NULL").run(user.id);
  revalidatePath("/", "layout");
  return true;
}

export async function seeRoll(...args: Parameters<typeof seeRollImpl>) {
  return guard(seeRollImpl, args);
}
export async function playPique(...args: Parameters<typeof playPiqueImpl>) {
  return guard(playPiqueImpl, args);
}
export async function tradeChoices(...args: Parameters<typeof tradeChoicesImpl>) {
  return guard(tradeChoicesImpl, args);
}
export async function markPiquesSeen(...args: Parameters<typeof markPiquesSeenImpl>) {
  return guard(markPiquesSeenImpl, args);
}
export async function reroll(...args: Parameters<typeof rerollImpl>) {
  return guard(rerollImpl, args);
}
export async function build(...args: Parameters<typeof buildImpl>) {
  return guard(buildImpl, args);
}
export async function claimTier(...args: Parameters<typeof claimTierImpl>) {
  return guard(claimTierImpl, args);
}
export async function setFrame(...args: Parameters<typeof setFrameImpl>) {
  return guard(setFrameImpl, args);
}
export async function createGang(...args: Parameters<typeof createGangImpl>) {
  return guard(createGangImpl, args);
}
export async function joinGang(...args: Parameters<typeof joinGangImpl>) {
  return guard(joinGangImpl, args);
}
export async function leaveGang(...args: Parameters<typeof leaveGangImpl>) {
  return guard(leaveGangImpl, args);
}
export async function claimGangReward(...args: Parameters<typeof claimGangRewardImpl>) {
  return guard(claimGangRewardImpl, args);
}
export async function ackNotices(...args: Parameters<typeof ackNoticesImpl>) {
  return guard(ackNoticesImpl, args);
}
