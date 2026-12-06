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
}; // quien pierde un país recupera la mitad del precio base
export const REVENGE_HOURS = 48;

/** País del globo: centro (lon, lat) y contornos como listas planas [lon, lat, lon, lat…]. */
export type Country = { id: string; name: string; c: ContinentId; t: number; ll: [number, number]; g: number[][] };

/** Bandera a partir del código del país (🇪🇸). */
export const flag = (id: string) => (id.length === 2 ? String.fromCodePoint(...[...id].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "🏳️");
