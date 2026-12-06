/**
 * Reglas del mundo (las usan el servidor y el navegador).
 *
 * - Cada pandilla tiene un TESORO: sus miembros aportan monedas y los países pagan tributo cada día.
 * - Con el tesoro se CONQUISTAN países. Un país libre cuesta su precio base (según su tamaño).
 * - Un país de otra pandilla cuesta más cuanto más esté aprendiendo esa pandilla (su DEFENSA).
 *   Si una pandilla deja de aprender, sus países se abaratan y otros se los pueden quitar.
 * - Quien pierde un país recupera la mitad de su precio base y tiene 48 h para recuperarlo con descuento.
 * - La CAPITAL (el primer país de cada pandilla) no se puede quitar mientras la pandilla aprenda algo cada semana.
 * - Tener un continente entero dobla el tributo de sus países.
 */

export type ContinentId = "EU" | "AS" | "AF" | "NA" | "SA" | "OC";

export const CONTINENTS: Record<ContinentId, { name: string; emoji: string }> = {
  EU: { name: "Europa", emoji: "🏰" },
  AS: { name: "Asia", emoji: "🏯" },
  AF: { name: "África", emoji: "🦁" },
  NA: { name: "América del Norte", emoji: "🗽" },
  SA: { name: "Sudamérica", emoji: "🌎" },
  OC: { name: "Oceanía", emoji: "🏝️" },
};

/** Precio base y tributo al día según el tamaño del país (1 = pequeño … 5 = enorme). */
export const BASE_PRICE = [0, 60, 120, 220, 400, 700];
export const TRIBUTE = [0, 1, 2, 3, 5, 8];
export const TIER_NAMES = ["", "Pequeño", "Mediano", "Grande", "Muy grande", "Enorme"];

export const DEFENSE_PER_LESSON = 0.05; // cada lección de la pandilla en 7 días: +5 % de defensa
export const MAX_DEFENSE = 1.5; // como mucho, +150 %
export const REFUND = 0.5; // quien pierde un país recupera la mitad del precio base
export const REVENGE_HOURS = 48;
export const REVENGE_OFF = 0.3; // −30 % para recuperar lo que te quitaron
export const TRIBUTE_CAP_HOURS = 72; // el tributo se acumula como mucho 3 días
export const CONTINENT_MULT = 2;
export const MIN_DONATION = 10;
export const MAX_DONATION = 5000;

/** Países que puede tener una pandilla a la vez (más miembros, más imperio). */
export const maxCountries = (members: number) => 3 + members * 3;

export const defenseFor = (lessons7d: number) => Math.min(MAX_DEFENSE, lessons7d * DEFENSE_PER_LESSON);

export function conquestPrice(tier: number, defense: number, revenge: boolean) {
  const p = Math.ceil(BASE_PRICE[tier] * (1 + defense));
  return revenge ? Math.ceil(p * (1 - REVENGE_OFF)) : p;
}

/** Color fijo de cada pandilla en el mapa (sale de su id). */
export function gangColor(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 80% 58%)`;
}

/** País del globo: centro (lon, lat) y contornos como listas planas [lon, lat, lon, lat…]. */
export type Country = { id: string; name: string; c: ContinentId; t: number; ll: [number, number]; g: number[][] };

/** Bandera a partir del código del país (🇪🇸). */
export const flag = (id: string) => (id.length === 2 ? String.fromCodePoint(...[...id].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "🏳️");
