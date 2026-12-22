import "server-only";
import { randomInt } from "node:crypto";
import { balanceOf, rescueOffer } from "@/lib/rewards/coins";
import { db, newId, tx } from "@/lib/core/db";
import { UserError } from "@/lib/core/errors";
import { dayKey } from "@/lib/game/game";
import {
  ABILITIES,
  abilityText,
  albumCoins,
  BIG_PACK,
  bandOf,
  type PriceBand,
  priceOf,
  STAR_PACK_WEIGHT,

  DEAL_OFF,
  DEALS,
  EXCLUSIVE_IDS,
  EXTRA_ATTACK_PRICE,
  GAME_CHAR,
  GOLD_PACK_PRICE,
  MAX_EXTRA_BUY,
  PACK_TIER_ODDS,
  PITY,
  TIER_ORDER,
  TIERS,
  tierOf,
  type AbilityKind,
  type Tier,
} from "@/lib/game/vm-rules";
import { abilityNum, addExtra, autoEquipIfRoom, extraToday, myCards, powersOf, teamOf } from "@/lib/game/vm";

/**
 * Personajes del juego (docs/juego-vuelta-al-mundo.md, 5 y 6): sobres, tienda y presentaciones.
 * Cada sobre trae un personaje del juego; si ya lo tenías, monedas. Todo dentro de transacciones; el servidor decide lo que sale.
 */

type Who = { id: string; role: string };
/** Lo que vale de media lo que trae (ver CHAR_PRICE): no es un atajo para llenar la colección. */
export const PACK_PRICE = 200;

type CardInfo = { id: string; name: string; image: string | null; focus: number; rarity: string };
/** Los personajes del juego que salen en sobres y en la tienda (activos y de la lista de vm-rules; los exclusivos de temporada, no). */
const pool = async () =>
  (await db.prepare("SELECT k.id, k.name, k.image, k.focus, k.rarity FROM cards k WHERE k.active = 1 AND k.course_id IS NULL").all() as CardInfo[]).filter(
    (c) => GAME_CHAR[c.id] && !EXCLUSIVE_IDS.has(c.id),
  );

async function coins(userId: string, amount: number, kind: string, ref: string, note: string) {
  await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, ?, ?, ?)").run(userId, amount, kind, ref, note.slice(0, 120));
}

export type Drop = {
  /** Su forma: Normal, Plata u Oro. */
  tier: Tier;
  /** Ya lo tenías: te da monedas. */
  repeat: boolean;
  coins?: number;
  card: { id: string; name: string; image: string | null; ability: string; text: string };
};

const dropOf = (c: CardInfo, repeat: boolean, n?: number): Drop => {
  const g = GAME_CHAR[c.id];
  return {
    tier: g.tier,
    repeat,
    coins: n,
    card: { id: c.id, name: c.name, image: c.image, ability: ABILITIES[g.ability].name, text: abilityText(g.ability, g.value) },
  };
};

/** Qué forma sale. Suerte sube Plata y Oro; el sobre dorado trae Oro seguro y el plateado, Plata u Oro. */
function rollTier(luck: number, min: Tier, pity: boolean): Tier {
  if (pity || min === "oro") return "oro";
  const tiers = TIER_ORDER.slice(TIER_ORDER.indexOf(min));
  const w = (t: Tier) => PACK_TIER_ODDS[t] * (t === "comun" ? 1 : 1 + luck);
  let r = randomInt(1_000_000) / 1_000_000 * tiers.reduce((n, t) => n + w(t), 0);
  for (const t of tiers) if ((r -= w(t)) < 0) return t;
  return tiers[tiers.length - 1];
}

/** Abre un sobre (6.1): un personaje del juego al azar de la forma que toque. Lo decide el servidor. */
async function openPackFor(userId: string, min: Tier): Promise<Drop> {
  const all = await pool();
  if (!all.length) throw new UserError("Ahora no hay personajes en los sobres.");
  const luck = ((await powersOf(userId)).suerte?.value ?? 0) / 100;
  const pity = (await db.prepare("SELECT pity FROM vm_members WHERE user_id = ?").get(userId) as { pity: number } | undefined)?.pity ?? 0;
  let tier = rollTier(luck, min, pity + 1 >= PITY);
  // Si de esa forma no hay ninguno, la más cercana por debajo
  while (!all.some((c) => tierOf(c.rarity) === tier) && tier !== "comun") tier = TIER_ORDER[TIER_ORDER.indexOf(tier) - 1];
  // Las estrellas salen 3 veces menos que los demás de su forma
  const list = all.filter((c) => tierOf(c.rarity) === tier);
  const weight = (x: CardInfo) => (bandOf(GAME_CHAR[x.id]) === "estrella" ? STAR_PACK_WEIGHT : 1);
  let r = (randomInt(1_000_000) / 1_000_000) * list.reduce((n, x) => n + weight(x), 0);
  const c = list.find((x) => (r -= weight(x)) < 0) ?? list[list.length - 1];
  await db.prepare("UPDATE vm_members SET pity = ? WHERE user_id = ?").run(tier === "oro" ? 0 : pity + 1, userId);
  if (await db.prepare("SELECT 1 FROM user_cards WHERE user_id = ? AND card_id = ?").get(userId, c.id)) {
    // Las copias repetidas de personajes del juego van al montón de repetidas para intercambiarlas en Puzles.
    await db.prepare("UPDATE user_cards SET copies = copies + 1 WHERE user_id = ? AND card_id = ?").run(userId, c.id);
    return dropOf(c, true);
  }
  await db.prepare("INSERT INTO user_cards (id, user_id, card_id) VALUES (?, ?, ?)").run(newId(), userId, c.id);
  await autoEquipIfRoom(userId, c.id);
  // Ya se presenta al abrir el sobre: no hace falta otra pantalla de «¡Nuevo!»
  await db.prepare("INSERT INTO vm_intro (user_id, card_id, seen_at) VALUES (?, ?, datetime('now')) ON CONFLICT DO NOTHING").run(userId, c.id);
  if (tier === "oro") await db.prepare("INSERT INTO vm_log (kind, country, team, user_id) VALUES ('leyenda', ?, ?, ?)").run(c.id, (await teamOf(userId)) ?? "", userId);
  return dropOf(c, false);
}


/** Un sobre sin abrir para Mis personajes. */
export async function givePack(userId: string, source: string, ref: string) {
  await db.prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").run(newId(), userId, source, ref);
}

/** Sobres que tiene sin abrir. */
export async function unopenedPacks(userId: string) {
  return (await db.prepare("SELECT COUNT(*) AS n FROM vm_packs WHERE user_id = ? AND opened_at IS NULL").get(userId) as { n: number }).n;
}

export function openOnePack(userId: string): Promise<Drop> {
  return tx(async () => {
    // Los sobres dorados primero (se han pagado caros: que se vean ya)
    const p = await db
      .prepare("SELECT id, source FROM vm_packs WHERE user_id = ? AND opened_at IS NULL ORDER BY source = 'oro' DESC, source = 'plata' DESC, created_at LIMIT 1")
      .get(userId) as { id: string; source: string } | undefined;
    if (!p) throw new UserError("No tienes sobres sin abrir.");
    const drop = await openPackFor(userId, p.source === "oro" ? "oro" : p.source === "plata" ? "plata" : "comun");
    const r = await db.prepare("UPDATE vm_packs SET opened_at = datetime('now'), result = ? WHERE id = ? AND opened_at IS NULL").run(JSON.stringify(drop), p.id);
    if (!r.changes) throw new UserError("Ese sobre ya estaba abierto.");
    return drop;
  }, "u:" + userId);
}

export function buyPack(userId: string) {
  return tx(async () => {
    if (await balanceOf(userId) < PACK_PRICE) throw new UserError(`Te faltan monedas: un sobre cuesta ${PACK_PRICE}.`);
    const ref = `${Date.now()}-${randomInt(1e9)}`;
    await coins(userId, -PACK_PRICE, "mundo_tienda", ref, "Tienda: sobre");
    await db.prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, 'tienda', ?)").run(newId(), userId, ref);
  }, "u:" + userId);
}

/** Personajes nuevos que aún no se le han presentado (9.3): los del juego con su habilidad; los del álbum, con lo que dan. */
export async function pendingIntros(user: Who) {
  if (user.role === "admin") return [];
  const rows = (await db
    .prepare(
      `SELECT k.id, k.name, COALESCE(k.image, c.cover) AS image, k.focus, k.rarity, k.course_id, uc.holo_at IS NOT NULL AS holo,
         (SELECT COUNT(*) FROM lessons l WHERE l.course_id = k.course_id AND l.published = 1)::int AS lessons
       FROM user_cards uc JOIN cards k ON k.id = uc.card_id LEFT JOIN courses c ON c.id = k.course_id
       LEFT JOIN vm_intro i ON i.user_id = uc.user_id AND i.card_id = uc.card_id
       WHERE uc.user_id = ? AND i.card_id IS NULL`,
    )
    .all(user.id)) as { id: string; name: string; image: string | null; focus: number; rarity: string; course_id: string | null; holo: number; lessons: number }[];
  return rows
    .map((r) => {
      const g = GAME_CHAR[r.id];
      if (g) return { id: r.id, name: r.name, image: r.image, focus: r.focus, rarity: g.tier, tier: TIERS[g.tier].name, text: abilityText(g.ability, g.value) };
      if (!r.course_id) return null;
      const n = albumCoins(r.lessons);
      return { id: r.id, name: r.name, image: r.image, focus: r.focus, rarity: r.rarity, tier: "Álbum", text: `te da ${n} ${n === 1 ? "moneda" : "monedas"} al día (recógelas en tu álbum)` };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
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
/** Solo leyendo: ¿hay protectores o salvavidas que aplicar? Casi nunca: así abrir el juego no hace esperar a nadie.
 *  Se puede lanzar a la vez que el resto de la carga de la página (todo va en una sola ola). */
export async function protectorsDue(userId: string, week: string): Promise<boolean> {
  const [salv, offer, have, done] = await Promise.all([
    powersOf(userId).then((p) => p.salvavidas?.value ?? 0),
    rescueOffer(userId),
    protectorsOf(userId),
    db.prepare("SELECT 1 FROM vm_meta WHERE key = ?").get(`salv:${userId}:${week}`),
  ]);
  return (salv > 0 && !done) || (!!offer && have >= 1);
}

export async function applyProtectors(userId: string, week: string, due?: boolean) {
  // Antes de ponerse en la fila de la escuela, se mira (solo leyendo) si hay algo que hacer. Dentro se vuelve a comprobar todo.
  if (!(due ?? (await protectorsDue(userId, week)))) return;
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
      }, "u:" + userId);
}

export function buyProtector(userId: string) {
  return tx(async () => {
    if (await protectorsOf(userId) >= MAX_PROTECTORS) throw new UserError(`Ya tienes ${MAX_PROTECTORS} protectores guardados.`);
    if (await balanceOf(userId) < PROTECTOR_PRICE) throw new UserError(`Te faltan monedas: un protector cuesta ${PROTECTOR_PRICE}.`);
    await coins(userId, -PROTECTOR_PRICE, "mundo_tienda", `prot:${Date.now()}:${randomInt(1e9)}`, "Tienda: protector de racha");
    await db.prepare("UPDATE vm_members SET protectors = protectors + 1 WHERE user_id = ?").run(userId);
  }, "u:" + userId);
}

// ---------- Tienda: personajes del juego, ofertas del día y más ----------

/** Lo que se vende en la tienda: todos los personajes del juego. */
const shopPool = pool;
const fnv = (x: string) => {
  let n = 2166136261;
  for (const ch of x) n = Math.imul(n ^ ch.charCodeAt(0), 16777619) >>> 0;
  return n;
};
/** La oferta de hoy: DEALS personajes al azar del día (ahora 1), iguales para todos. */
async function dealIds(day = dayKey()): Promise<Set<string>> {
  return new Set(
    (await shopPool())
      .map((c) => ({ id: c.id, k: fnv(`${day}:${c.id}`) }))
      .sort((a, b) => a.k - b.k)
      .slice(0, DEALS)
      .map((c) => c.id),
  );
}
const fullPrice = (id: string) => priceOf(GAME_CHAR[id]);
const charPrice = (id: string, deal: boolean) => Math.round((fullPrice(id) * (deal ? 1 - DEAL_OFF : 1)) / 10) * 10;

export type ShopChar = {
  id: string;
  name: string;
  image: string | null;
  focus: number;
  rarity: string;
  tier: Tier;
  ability: string;
  kind: AbilityKind;
  text: string;
  state: "tienes" | "libre";
  price: number;
  full: number;
  deal: boolean;
  /** Estrella, fuerte o normal dentro de su forma: por eso no todos cuestan lo mismo. */
  band: PriceBand;
};

/** Los personajes del juego que se venden, con lo que cuestan para ti. */
export async function shopCatalog(userId: string): Promise<ShopChar[]> {
  const [cards, deals, pool] = await Promise.all([myCards(userId), dealIds(), shopPool()]);
  const mine = new Set(cards.map((c) => c.id));
  return pool
    .map((c) => {
      const g = GAME_CHAR[c.id];
      const deal = deals.has(c.id);
      return {
        id: c.id,
        name: c.name,
        image: c.image,
        focus: c.focus,
        rarity: c.rarity,
        tier: g.tier,
        ability: ABILITIES[g.ability].name,
        kind: ABILITIES[g.ability].kind,
        text: abilityText(g.ability, abilityNum(c.id)),
        state: mine.has(c.id) ? ("tienes" as const) : ("libre" as const),
        price: charPrice(c.id, deal),
        full: fullPrice(c.id),
        deal,
        band: bandOf(g),
      };
    })
    .sort((a, b) => a.full - b.full || a.name.localeCompare(b.name, "es"));
}

/** Comprar un personaje del juego que no tienes: es tuyo y su habilidad cuenta desde ya. `seen`: el precio que tenía en pantalla. */
export function buyCharacter(userId: string, cardId: unknown, seen?: unknown) {
  if (typeof cardId !== "string") throw new UserError("Ese personaje no existe.");
  return tx(async () => {
    const c = (await shopPool()).find((x) => x.id === cardId);
    if (!c) throw new UserError("Ese personaje no está en la tienda.");
    if (await db.prepare("SELECT 1 FROM user_cards WHERE user_id = ? AND card_id = ?").get(userId, cardId)) throw new UserError("Ya lo tienes.");
    const price = charPrice(c.id, (await dealIds()).has(c.id));
    // La oferta cambia a medianoche: nunca se cobra más de lo que ponía
    if (typeof seen === "number" && price > seen) throw new UserError(`La oferta ya ha cambiado: ahora cuesta ${price} monedas. No se te ha cobrado nada.`);
    if (await balanceOf(userId) < price) throw new UserError(`Te faltan monedas: cuesta ${price}.`);
    await coins(userId, -price, "mundo_tienda", `char:${cardId}:${Date.now()}`, `Tienda: ${c.name}`);
    await db.prepare("INSERT INTO user_cards (id, user_id, card_id) VALUES (?, ?, ?)").run(newId(), userId, cardId);
    await autoEquipIfRoom(userId, cardId);
    return { locked: false, name: c.name };
  }, "u:" + userId);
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
  }, "u:" + userId);
}

/** Un ataque más para hoy (como mucho 2 comprados al día). */
export function buyExtraAttack(userId: string) {
  return tx(async () => {
    if ((await extraToday(userId)).bought >= MAX_EXTRA_BUY) throw new UserError(`Hoy ya has comprado ${MAX_EXTRA_BUY} ataques de más. Mañana, más.`);
    if (await balanceOf(userId) < EXTRA_ATTACK_PRICE) throw new UserError(`Te faltan monedas: cuesta ${EXTRA_ATTACK_PRICE}.`);
    await coins(userId, -EXTRA_ATTACK_PRICE, "mundo_tienda", `extra:${Date.now()}-${randomInt(1e9)}`, "Tienda: ataque extra");
    await addExtra(userId, "bought", 1);
  }, "u:" + userId);
}
