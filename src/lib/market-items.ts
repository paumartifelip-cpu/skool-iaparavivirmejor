/**
 * Catálogo del mercado: cosas para lucir que se compran con monedas ganadas aprendiendo.
 * Nada de esto da ventaja en el juego: solo se ve. Se usa en el servidor y en el navegador.
 */
import { BADGES, DESIGNS, NAME_COLORS, type DesignId } from "./card-designs";
import { FRAMES, type FrameId } from "./game-rules";

export type Slot = "design" | "color" | "badge" | "frame";

export type Item = { id: string; slot: Slot; ref: string; name: string; price: number; text: string };

const design = (ref: DesignId, price: number, text: string): Item => ({ id: `design:${ref}`, slot: "design", ref, name: DESIGNS[ref].name, price, text });
const color = (ref: string, price: number): Item => ({
  id: `color:${ref}`,
  slot: "color",
  ref,
  name: NAME_COLORS[ref].name,
  price,
  text: "Tu nombre en este color en la comunidad y en los comentarios.",
});
const badge = (ref: string, price: number): Item => ({
  id: `badge:${ref}`,
  slot: "badge",
  ref,
  name: `${BADGES[ref].emoji} ${BADGES[ref].name}`,
  price,
  text: "Una insignia junto a tu nombre, en toda la escuela.",
});
const frame = (ref: FrameId, price: number): Item => ({ id: `frame:${ref}`, slot: "frame", ref, name: FRAMES[ref].name, price, text: "Un aro de color alrededor de tu foto." });

export const ITEMS: Item[] = [
  design("aurora", 300, "Luces del norte en azul, lila y rosa."),
  design("hielo", 300, "Blanco y azul glaciar."),
  design("neon", 400, "Negro con letras verde neón."),
  design("lava", 400, "Rojo y naranja volcánico."),
  design("galaxia", 600, "Estrellas y nebulosas moradas."),
  design("oronegro", 900, "Negro con letras doradas. La más exclusiva."),
  color("azul", 120),
  color("lima", 120),
  color("coral", 120),
  color("dorado", 350),
  color("arcoiris", 600),
  badge("cohete", 80),
  badge("cerebro", 80),
  badge("fuego", 120),
  badge("unicornio", 200),
  badge("diamante", 300),
  badge("corona", 500),
  frame("neon", 250),
  frame("fuego", 300),
  frame("arcoiris", 450),
];

export const SLOT_NAMES: Record<Slot, string> = {
  design: "Diseños de carta",
  color: "Color de tu nombre",
  badge: "Insignias",
  frame: "Marcos de foto",
};

/** Oferta del día: un artículo un 30 % más barato, el mismo para todos, cambia cada día. */
export const DEAL_OFF = 0.3;
export function dealOf(day: string): string {
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ITEMS[h % ITEMS.length].id;
}
export const priceOf = (item: Item, day: string) => (dealOf(day) === item.id ? Math.round(item.price * (1 - DEAL_OFF)) : item.price);
