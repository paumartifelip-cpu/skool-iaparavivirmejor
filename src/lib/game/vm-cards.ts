import "server-only";
import { randomInt } from "node:crypto";
import { balanceOf, rescueOffer } from "@/lib/rewards/coins";
import { db, newId, tx } from "@/lib/core/db";
import { UserError } from "@/lib/core/errors";
import { dayKey } from "@/lib/game/game";
import { MAX_LEVEL, LEVEL_COST } from "@/lib/rewards/card-levels";
import {
  abilityText,
  FIVE,
  LEYENDA_REPEAT_COINS,
  MAX_GIFTS_PER_DAY,
  PACK_ODDS,
  PITY,
  SELL_PRICE,
  VERSION_LEVEL,
  ABILITIES,
  BIG_PACK,
  LADDER_BY_RARITY,
  PRICE_LADDER,
  DEAL_OFF,
  DEALS,
  EXTRA_ATTACK_PRICE,
  GOLD_PACK_PRICE,
  MAX_EXTRA_BUY,
  type AbilityKind,
  type Version,
} from "@/lib/game/vm-rules";
import { abilityOf, addExtra, extraToday, myCards, powersOf, rawFive, teamOf, writeFive } from "@/lib/game/vm";

/**
 * Personajes de «La vuelta al mundo»: sobres (con Oro y Leyenda), candados, tienda, regalos y tus 5.
 * Todo dentro de transacciones; el servidor decide lo que sale.
 */

type Who = { id: string; role: string };
const RANK: Record<string, number> = { normal: 0, oro: 1, leyenda: 2 };
export const BUY_PRICE: Record<string, number> = { comun: 20, plata: 60, oro: 160 };
export const PACK_PRICE = 60;

type CardInfo = { id: string; name: string; image: string | null; focus: number; rarity: string; ability: string; shelf: string | null; course_id: string | null };
const CARD = `SELECT k.id, k.name, COALESCE(k.image, c.cover) AS image, k.focus, k.rarity, k.ability, c.shelf, k.course_id
  FROM cards k LEFT JOIN courses c ON c.id = k.course_id`;
const cardInfo = async (id: string) => await db.prepare(`${CARD} WHERE k.id = ?`).get(id) as CardInfo | undefined;
/** Personajes que se pueden conseguir: activos, con habilidad y de un curso publicado (o especiales). */
const pool = async () =>
  (await db.prepare(`${CARD} WHERE k.active = 1 AND (k.course_id IS NULL OR c.published = 1)`).all() as CardInfo[]).filter((c) => abilityOf(c));

async function coins(userId: string, amount: number, kind: string, ref: string, note: string) {
  await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, ?, ?, ?)").run(userId, amount, kind, ref, note.slice(0, 120));
}

export type Drop = {
  kind: "copia" | "monedas" | "oro" | "leyenda" | "especial";
  coins?: number;
  card?: { id: string; name: string; image: string | null; focus: number; rarity: string; text: string | null; locked: boolean; course?: string | null };
};

/** Pone una versión (Oro o Leyenda) a un personaje. */
async function applyVersion(userId: string, card: CardInfo, version: "oro" | "leyenda"): Promise<Drop> {
  const owned = await db.prepare("SELECT level, version FROM user_cards WHERE user_id = ? AND card_id = ?").get(userId, card.id) as
    | { level: number; version: string }
    | undefined;
  const ab = abilityOf(card);
  const base = { id: card.id, name: card.name, image: card.image, focus: card.focus, rarity: card.rarity };
  if (owned) {
    if (version === "leyenda" && owned.version === "leyenda") {
      await coins(userId, LEYENDA_REPEAT_COINS, "mundo", `leyrep:${card.id}:${Date.now()}`, `Leyenda repetida: ${card.name}`);
      return { kind: "monedas", coins: LEYENDA_REPEAT_COINS, card: { ...base, text: null, locked: false } };
    }
    const level = Math.max(owned.level, VERSION_LEVEL[version]);
    const v = RANK[version] > RANK[owned.version] ? version : owned.version;
    await db.prepare("UPDATE user_cards SET level = ?, version = ? WHERE user_id = ? AND card_id = ?").run(level, v, userId, card.id);
    return { kind: version, card: { ...base, text: ab ? abilityText(ab, level) : null, locked: false } };
  }
  // Que no tenía: suyo ya, con esa versión (también los de curso: funcionan desde el primer momento)
  await db.prepare("INSERT INTO user_cards (id, user_id, card_id, level, version) VALUES (?, ?, ?, ?, ?)").run(newId(), userId, card.id, VERSION_LEVEL[version], version);
  return { kind: version, card: { ...base, text: ab ? abilityText(ab, VERSION_LEVEL[version]) : null, locked: false } };
}

/** Al acabar un curso: si su personaje estaba con candado, se despierta con la versión que le salió. */
export async function awakenLocked(userId: string, cardId: string) {
  const l = await db.prepare("SELECT version FROM vm_locked WHERE user_id = ? AND card_id = ?").get(userId, cardId) as { version: string } | undefined;
  if (!l) return;
  const v = (l.version in VERSION_LEVEL ? l.version : "normal") as Version;
  await db.prepare("UPDATE user_cards SET level = GREATEST(level, ?), version = ? WHERE user_id = ? AND card_id = ?").run(VERSION_LEVEL[v], v, userId, cardId);
  await db.prepare("DELETE FROM vm_locked WHERE user_id = ? AND card_id = ?").run(userId, cardId);
}

const pickWeighted = <T,>(items: T[], w: (x: T) => number): T => {
  const total = items.reduce((n, x) => n + w(x), 0);
  let r = randomInt(Math.max(1, Math.round(total * 1000))) / 1000;
  for (const x of items) {
    r -= w(x);
    if (r < 0) return x;
  }
  return items[items.length - 1];
};

/** Abre un sobre (6.1). Lo que sale lo decide el servidor. */
async function openPackFor(userId: string, forced?: "oro"): Promise<Drop> {
  const mine = await myCards(userId);
  const luck = ((await powersOf(userId)).suerte?.value ?? 0) / 100;
  const m = await db.prepare("SELECT pity FROM vm_members WHERE user_id = ?").get(userId) as { pity: number } | undefined;
  const pity = m?.pity ?? 0;
  const all = await pool();
  let roll = randomInt(100);
  let kind: Drop["kind"];
  if (forced) kind = forced;
  else if (pity + 1 >= PITY) kind = "leyenda";
  else if (roll < PACK_ODDS.leyenda) kind = "leyenda";
  else if ((roll -= PACK_ODDS.leyenda) < PACK_ODDS.special) kind = "especial";
  else if ((roll -= PACK_ODDS.special) < PACK_ODDS.oro) kind = "oro";
  else if ((roll -= PACK_ODDS.oro) < PACK_ODDS.coins) kind = "monedas";
  else kind = "copia";
  if (kind === "copia" && !mine.length) kind = "monedas";
  if ((kind === "oro" || kind === "leyenda") && !all.length) kind = "monedas";
  await db.prepare("UPDATE vm_members SET pity = ? WHERE user_id = ?").run(kind === "leyenda" ? 0 : pity + 1, userId);

  if (kind === "monedas") {
    const n = 5 + randomInt(11);
    await coins(userId, n, "mundo", `pack:${Date.now()}:${randomInt(1e9)}`, "Monedas de un sobre");
    return { kind, coins: n };
  }
  if (kind === "copia") {
    const w = (c: (typeof mine)[number]) => (c.rarity === "oro" ? 1 : c.rarity === "plata" ? 3 : 6) * (c.rarity === "comun" ? 1 : 1 + luck);
    const c = pickWeighted(mine, w);
    await db.prepare("UPDATE user_cards SET copies = copies + 1 WHERE user_id = ? AND card_id = ?").run(userId, c.id);
    return { kind, card: { id: c.id, name: c.name, image: c.image, focus: c.focus, rarity: c.rarity, text: c.text, locked: false } };
  }
  if (kind === "especial") {
    const specials = all.filter((c) => !c.course_id);
    const have = new Set(mine.map((c) => c.id));
    const missing = specials.filter((c) => !have.has(c.id));
    if (missing.length) {
      const c = missing[randomInt(missing.length)];
      await db.prepare("INSERT INTO user_cards (id, user_id, card_id) VALUES (?, ?, ?)").run(newId(), userId, c.id);
      const ab = abilityOf(c);
      return { kind, card: { id: c.id, name: c.name, image: c.image, focus: c.focus, rarity: c.rarity, text: ab ? abilityText(ab, 1) : null, locked: false } };
    }
    if (specials.length) {
      const c = specials[randomInt(specials.length)];
      await db.prepare("UPDATE user_cards SET copies = copies + 1 WHERE user_id = ? AND card_id = ?").run(userId, c.id);
      const mc = mine.find((x) => x.id === c.id);
      return { kind: "copia", card: { id: c.id, name: c.name, image: c.image, focus: c.focus, rarity: c.rarity, text: mc?.text ?? null, locked: false } };
    }
    const n = 10;
    await coins(userId, n, "mundo", `pack:${Date.now()}:${randomInt(1e9)}`, "Monedas de un sobre");
    return { kind: "monedas", coins: n };
  }
  // Oro o Leyenda de un personaje cualquiera
  const c = all[randomInt(all.length)];
  const drop = await applyVersion(userId, c, kind);
  if (kind === "leyenda" && drop.kind === "leyenda")
    await db.prepare("INSERT INTO vm_log (kind, country, team, user_id) VALUES ('leyenda', ?, ?, ?)").run(c.id, await teamOf(userId) ?? "", userId);
  return drop;
}

/** Sobres que tiene sin abrir. Solo se abren cuando tiene abiertos los personajes (los de antes se guardan). */
export async function unopenedPacks(userId: string) {
  return (await db.prepare("SELECT COUNT(*) AS n FROM vm_packs WHERE user_id = ? AND opened_at IS NULL").get(userId) as { n: number }).n;
}

export function openOnePack(userId: string): Promise<Drop> {
  return tx(async () => {
    // Los sobres dorados primero (se han pagado caros: que se vean ya)
    const p = await db
          .prepare("SELECT id, source FROM vm_packs WHERE user_id = ? AND opened_at IS NULL ORDER BY source = 'oro' DESC, created_at LIMIT 1")
          .get(userId) as { id: string; source: string } | undefined;
    if (!p) throw new UserError("No tienes sobres sin abrir.");
    const drop = await openPackFor(userId, p.source === "oro" ? "oro" : undefined);
    const r = await db.prepare("UPDATE vm_packs SET opened_at = datetime('now'), result = ? WHERE id = ? AND opened_at IS NULL").run(JSON.stringify(drop), p.id);
    if (!r.changes) throw new UserError("Ese sobre ya estaba abierto.");
    return drop;
  });
}

export function buyPack(userId: string) {
  return tx(async () => {
    if (await balanceOf(userId) < PACK_PRICE) throw new UserError(`Te faltan monedas: un sobre cuesta ${PACK_PRICE}.`);
    const ref = `${Date.now()}-${randomInt(1e9)}`;
    await coins(userId, -PACK_PRICE, "mundo_tienda", ref, "Tienda: sobre");
    await db.prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, 'tienda', ?)").run(newId(), userId, ref);
  });
}

/** Vender una copia repetida a la tienda (6.3). Nunca la última, ni Leyendas. */
export function sellCopy(userId: string, cardId: string) {
  return tx(async () => {
    const r = await db
          .prepare("SELECT uc.copies, uc.version, k.rarity, k.name FROM user_cards uc JOIN cards k ON k.id = uc.card_id WHERE uc.user_id = ? AND uc.card_id = ?")
          .get(userId, cardId) as { copies: number; version: string; rarity: string; name: string } | undefined;
    if (!r) throw new UserError("Ese personaje no es tuyo.");
    if (r.version === "leyenda") throw new UserError("Los Iconos no se venden.");
    if (r.copies < 1) throw new UserError("No tienes copias repetidas de este personaje. Tu última copia no se vende.");
    const price = SELL_PRICE[r.rarity] ?? SELL_PRICE.comun;
    const upd = await db.prepare("UPDATE user_cards SET copies = copies - 1 WHERE user_id = ? AND card_id = ? AND copies >= 1").run(userId, cardId);
    if (!upd.changes) throw new UserError("No tienes copias repetidas de este personaje.");
    await coins(userId, price, "mundo", `sell:${cardId}:${Date.now()}:${randomInt(1e9)}`, `Tienda: vendes ${r.name}`);
    return price;
  });
}

/** Comprar una copia de un personaje que ya tienes despierto. */
export function buyCopy(userId: string, cardId: string) {
  return tx(async () => {
    const r = await db.prepare("SELECT k.rarity, k.name FROM user_cards uc JOIN cards k ON k.id = uc.card_id WHERE uc.user_id = ? AND uc.card_id = ?").get(userId, cardId) as
      | { rarity: string; name: string }
      | undefined;
    if (!r) throw new UserError("Solo puedes comprar copias de personajes que ya tienes.");
    const price = BUY_PRICE[r.rarity] ?? BUY_PRICE.comun;
    if (await balanceOf(userId) < price) throw new UserError(`Te faltan monedas: cuesta ${price}.`);
    await coins(userId, -price, "mundo_tienda", `buy:${cardId}:${Date.now()}:${randomInt(1e9)}`, `Tienda: copia de ${r.name}`);
    await db.prepare("UPDATE user_cards SET copies = copies + 1 WHERE user_id = ? AND card_id = ?").run(userId, cardId);
    return price;
  });
}

export function upgrade(userId: string, cardId: string) {
  return tx(async () => {
    const row = await db.prepare("SELECT level, copies FROM user_cards WHERE user_id = ? AND card_id = ?").get(userId, cardId) as { level: number; copies: number } | undefined;
    if (!row) throw new UserError("Ese personaje no es tuyo.");
    if (row.level >= MAX_LEVEL) throw new UserError("Ya está al nivel máximo.");
    const cost = LEVEL_COST[row.level];
    if (row.copies < cost.copies) throw new UserError(`Te faltan copias: necesitas ${cost.copies}.`);
    if (await balanceOf(userId) < cost.coins) throw new UserError(`Te faltan monedas: necesitas ${cost.coins}.`);
    await db.prepare("UPDATE user_cards SET level = level + 1, copies = copies - ? WHERE user_id = ? AND card_id = ?").run(cost.copies, userId, cardId);
    await coins(userId, -cost.coins, "upgrade", `${cardId}:${row.level + 1}`, `Nivel ${row.level + 1}`);
    return row.level + 1;
  });
}

/** Regalar una copia repetida a un compañero de tu equipo (5.5). */
export function giftCopy(userId: string, toId: string, cardId: string) {
  return tx(async () => {
    const team = await teamOf(userId);
    if (!team || await teamOf(toId) !== team || toId === userId) throw new UserError("Solo puedes regalar a compañeros de tu equipo.");
    const today = dayKey();
    const n = (await db.prepare("SELECT COUNT(*) AS n FROM vm_gifts WHERE from_id = ? AND day = ?").get(userId, today) as { n: number }).n;
    if (n >= MAX_GIFTS_PER_DAY) throw new UserError(`Como mucho ${MAX_GIFTS_PER_DAY} regalos al día.`);
    const mine = await db.prepare("SELECT copies FROM user_cards WHERE user_id = ? AND card_id = ?").get(userId, cardId) as { copies: number } | undefined;
    if (!mine || mine.copies < 1) throw new UserError("Solo puedes regalar copias repetidas: siempre te queda al menos una.");
    const card = (await cardInfo(cardId))!;
    const theirs = await db.prepare("SELECT 1 FROM user_cards WHERE user_id = ? AND card_id = ?").get(toId, cardId);
    if (card.course_id && !theirs) throw new UserError("Un personaje de curso solo se regala a quien ya lo tiene: así nadie lo consigue sin hacer el curso.");
    await db.prepare("UPDATE user_cards SET copies = copies - 1 WHERE user_id = ? AND card_id = ? AND copies >= 1").run(userId, cardId);
    if (theirs) await db.prepare("UPDATE user_cards SET copies = copies + 1 WHERE user_id = ? AND card_id = ?").run(toId, cardId);
    else await db.prepare("INSERT INTO user_cards (id, user_id, card_id) VALUES (?, ?, ?)").run(newId(), toId, cardId);
    await db.prepare("INSERT INTO vm_gifts (from_id, to_id, card_id, day) VALUES (?, ?, ?, ?)").run(userId, toId, cardId, today);
  });
}

/** Guarda tus 5. Solo personajes tuyos y despiertos, sin repetir. */
export async function saveFive(userId: string, ids: unknown) {
  if (!Array.isArray(ids) || ids.length > FIVE) throw new UserError("Tus 5 son como mucho 5 personajes.");
  const mine = new Set((await myCards(userId)).map((c) => c.id));
  const clean: string[] = [];
  for (const id of ids) {
    if (typeof id !== "string" || !mine.has(id)) throw new UserError("Ese personaje no es tuyo.");
    if (clean.includes(id)) throw new UserError("Un personaje no puede estar dos veces.");
    clean.push(id);
  }
  await writeFive(userId, clean);
}

/** Si aún no ha elegido sus 5, se ponen solos los mejores. */
export async function autoFive(userId: string) {
  if (await rawFive(userId) !== "[]") return;
  const best: string[] = [];
  const seen = new Set<string>();
  for (const c of await myCards(userId)) {
    if (!c.ab || seen.has(c.ab)) continue;
    seen.add(c.ab);
    best.push(c.id);
    if (best.length === FIVE) break;
  }
  // Si no hay 5 habilidades distintas, se llenan los huecos con los demás (los mejores primero)
  for (const c of await myCards(userId)) {
    if (best.length >= FIVE) break;
    if (!best.includes(c.id)) best.push(c.id);
  }
  if (best.length) await writeFive(userId, best);
}

/** Personajes nuevos que aún no se le han presentado (9.3). Los que ya tenía al entrar en el juego no salen. */
export async function pendingIntros(user: Who) {
  if (user.role === "admin") return [];
  const [rows, cards] = await Promise.all([
    db
      .prepare(`SELECT uc.card_id FROM user_cards uc LEFT JOIN vm_intro i ON i.user_id = uc.user_id AND i.card_id = uc.card_id WHERE uc.user_id = ? AND i.card_id IS NULL`)
      .all(user.id) as Promise<{ card_id: string }[]>,
    myCards(user.id),
  ]);
  const mine = new Map(cards.map((c) => [c.id, c]));
  return rows
    .map((r) => mine.get(r.card_id))
    .filter((c): c is NonNullable<typeof c> => !!c)
    .map((c) => ({ id: c.id, name: c.name, image: c.image, focus: c.focus, rarity: c.rarity, text: c.text, version: c.version }));
}

export async function markIntros(userId: string, ids: unknown) {
  if (!Array.isArray(ids)) return;
  const ins = db.prepare("INSERT INTO vm_intro (user_id, card_id, seen_at) VALUES (?, ?, datetime('now')) ON CONFLICT DO NOTHING");
  for (const id of ids.slice(0, 100)) if (typeof id === "string") await ins.run(userId, id);
}

// ---------- Protectores de racha (7) ----------

export const PROTECTOR_PRICE = 50;
export const MAX_PROTECTORS = 2;

export async function protectorsOf(userId: string) {
  return (await db.prepare("SELECT protectors FROM vm_members WHERE user_id = ?").get(userId) as { protectors: number } | undefined)?.protectors ?? 0;
}

/** Cada semana, Salvavidas da protectores; y si ayer no jugó, se gasta uno solo y la racha sigue. */
export async function applyProtectors(userId: string, week: string) {
  // Antes de ponerse en la fila de la escuela, se mira (solo leyendo) si hay algo que hacer. Casi nunca lo hay:
  // así abrir el juego no hace esperar a nadie. Dentro se vuelve a comprobar todo.
  const [salv, offer, have] = await Promise.all([
    powersOf(userId).then((p) => p.salvavidas?.value ?? 0),
    rescueOffer(userId),
    protectorsOf(userId),
  ]);
  const salvDue = salv > 0 && !(await db.prepare("SELECT 1 FROM vm_meta WHERE key = ?").get(`salv:${userId}:${week}`));
  if (!salvDue && !(offer && have >= 1)) return;
  await tx(async () => {
        const salv = (await powersOf(userId)).salvavidas?.value ?? 0;
        if (salv) {
          const r = await db.prepare("INSERT INTO vm_meta (key, value) VALUES (?, '1') ON CONFLICT DO NOTHING").run(`salv:${userId}:${week}`);
          if (r.changes) await db.prepare("UPDATE vm_members SET protectors = LEAST(?, protectors + ?) WHERE user_id = ?").run(MAX_PROTECTORS, salv, userId);
        }
        const offer = await rescueOffer(userId);
        if (!offer || await protectorsOf(userId) < 1) return;
        const used = await db.prepare("UPDATE vm_members SET protectors = protectors - 1 WHERE user_id = ? AND protectors >= 1").run(userId);
        if (used.changes) await db.prepare("INSERT INTO user_days (user_id, day) VALUES (?, ?) ON CONFLICT DO NOTHING").run(userId, offer.day);
      });
}

export function buyProtector(userId: string) {
  return tx(async () => {
    if (await protectorsOf(userId) >= MAX_PROTECTORS) throw new UserError(`Ya tienes ${MAX_PROTECTORS} protectores guardados.`);
    if (await balanceOf(userId) < PROTECTOR_PRICE) throw new UserError(`Te faltan monedas: un protector cuesta ${PROTECTOR_PRICE}.`);
    await coins(userId, -PROTECTOR_PRICE, "mundo_tienda", `prot:${Date.now()}:${randomInt(1e9)}`, "Tienda: protector de racha");
    await db.prepare("UPDATE vm_members SET protectors = protectors + 1 WHERE user_id = ?").run(userId);
  });
}

// ---------- Tienda: todos los personajes, ofertas del día y más ----------

/** Las ofertas de hoy: 3 personajes al azar del día, iguales para todos. */
/** Lo que se vende en la tienda: de momento, solo los cromos de los cursos. */
const shopPool = async () => (await pool()).filter((c) => !!c.course_id);
async function dealIds(day = dayKey()): Promise<Set<string>> {
  const h = (x: string) => {
    let n = 2166136261;
    for (const ch of x) n = Math.imul(n ^ ch.charCodeAt(0), 16777619) >>> 0;
    return n;
  };
  return new Set(
    (await shopPool())
      .map((c) => ({ id: c.id, k: h(`${day}:${c.id}`) }))
      .sort((a, b) => a.k - b.k)
      .slice(0, DEALS)
      .map((c) => c.id),
  );
}
/** Precio de cada personaje: su escalón en la escalera de precios (fijo, igual para todos). */
const fnv = (x: string) => {
  let n = 2166136261;
  for (const ch of x) n = Math.imul(n ^ ch.charCodeAt(0), 16777619) >>> 0;
  return n;
};
async function basePrices(): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const pool = await shopPool();
  for (const [rarity, [lo, hi]] of Object.entries(LADDER_BY_RARITY)) {
    const list = pool.filter((c) => (c.rarity in LADDER_BY_RARITY ? c.rarity : "comun") === rarity).sort((a, b) => fnv(a.id) - fnv(b.id));
    list.forEach((c, i) => out.set(c.id, PRICE_LADDER[lo + Math.floor((i * (hi - lo + 1)) / list.length)]));
  }
  return out;
}
const charPrice = async (id: string, deal: boolean, prices?: Map<string, number>) =>
  Math.round(((prices ?? (await basePrices())).get(id) ?? PRICE_LADDER[0]) * (deal ? 1 - DEAL_OFF : 1));

export type ShopChar = {
  id: string;
  name: string;
  image: string | null;
  focus: number;
  rarity: string;
  ability: string;
  kind: AbilityKind;
  text: string;
  course: string | null;
  state: "tienes" | "candado" | "libre";
  price: number;
  full: number;
  deal: boolean;
  copyPrice: number;
};

/** Todos los personajes que se pueden conseguir, con lo que cuestan para ti. */
export async function shopCatalog(userId: string): Promise<ShopChar[]> {
  const mine = new Set((await myCards(userId)).map((c) => c.id));
  const locked = new Set((await db.prepare("SELECT card_id FROM vm_locked WHERE user_id = ?").all(userId) as { card_id: string }[]).map((r) => r.card_id));
  const deals = await dealIds();
  const prices = await basePrices();
  const titles = new Map((await db.prepare("SELECT id, title FROM courses").all() as { id: string; title: string }[]).map((r) => [r.id, r.title]));
  const list: ShopChar[] = [];
  for (const c of await shopPool()) {
      const ab = abilityOf(c)!;
      const deal = deals.has(c.id);
      list.push({
        id: c.id,
        name: c.name,
        image: c.image,
        focus: c.focus,
        rarity: c.rarity,
        ability: ABILITIES[ab].name,
        kind: ABILITIES[ab].kind,
        text: abilityText(ab, 1),
        course: c.course_id ? (titles.get(c.course_id) ?? null) : null,
        state: mine.has(c.id) ? ("tienes" as const) : locked.has(c.id) ? ("candado" as const) : ("libre" as const),
        price: await charPrice(c.id, deal, prices),
        full: await charPrice(c.id, false, prices),
        deal,
        copyPrice: BUY_PRICE[c.rarity] ?? BUY_PRICE.comun,
      });
  }
  return list.sort((a, b) => a.full - b.full || a.name.localeCompare(b.name, "es"));
}

/** Comprar un personaje que no tienes: es tuyo y funciona desde el primer momento. */
export function buyCharacter(userId: string, cardId: unknown) {
  if (typeof cardId !== "string") throw new UserError("Ese personaje no existe.");
  return tx(async () => {
    const c = (await shopPool()).find((x) => x.id === cardId);
    if (!c) throw new UserError("Ese personaje no está en la tienda.");
    if (await db.prepare("SELECT 1 FROM user_cards WHERE user_id = ? AND card_id = ?").get(userId, cardId)) throw new UserError("Ya lo tienes: compra copias para subirlo de nivel.");
    const price = await charPrice(c.id, (await dealIds()).has(c.id));
    if (await balanceOf(userId) < price) throw new UserError(`Te faltan monedas: cuesta ${price}.`);
    await coins(userId, -price, "mundo_tienda", `char:${cardId}:${Date.now()}`, `Tienda: ${c.name}`);
    await db.prepare("INSERT INTO user_cards (id, user_id, card_id) VALUES (?, ?, ?)").run(newId(), userId, cardId);
    return { locked: false, name: c.name };
  });
}

/** Lote de sobres (más barato que uno a uno) o un sobre dorado (Oro seguro). */
export function buyBundle(userId: string, what: unknown) {
  if (what !== "lote" && what !== "oro") throw new UserError("Eso no está en la tienda.");
  return tx(async () => {
    const price = what === "lote" ? BIG_PACK.price : GOLD_PACK_PRICE;
    if (await balanceOf(userId) < price) throw new UserError(`Te faltan monedas: cuesta ${price}.`);
    const ref = `${what}:${Date.now()}-${randomInt(1e9)}`;
    await coins(userId, -price, "mundo_tienda", ref, what === "lote" ? `Tienda: lote de ${BIG_PACK.n} sobres` : "Tienda: sobre dorado");
    const n = what === "lote" ? BIG_PACK.n : 1;
    for (let i = 0; i < n; i++) await db.prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, ?, ?)").run(newId(), userId, what === "oro" ? "oro" : "tienda", `${ref}:${i}`);
    return n;
  });
}

/** Un ataque más para hoy (como mucho 2 comprados al día). */
export function buyExtraAttack(userId: string) {
  return tx(async () => {
    if ((await extraToday(userId)).bought >= MAX_EXTRA_BUY) throw new UserError(`Hoy ya has comprado ${MAX_EXTRA_BUY} ataques de más. Mañana, más.`);
    if (await balanceOf(userId) < EXTRA_ATTACK_PRICE) throw new UserError(`Te faltan monedas: cuesta ${EXTRA_ATTACK_PRICE}.`);
    await coins(userId, -EXTRA_ATTACK_PRICE, "mundo_tienda", `extra:${Date.now()}-${randomInt(1e9)}`, "Tienda: ataque extra");
    await addExtra(userId, "bought", 1);
  });
}
