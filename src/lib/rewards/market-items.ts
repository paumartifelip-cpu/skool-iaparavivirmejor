/**
 * Catálogo de la tienda («para lucir»): cosas que se compran con monedas ganadas aprendiendo.
 * Nada de esto da ventaja en el juego: solo se ve. Se usa en el servidor y en el navegador.
 */
import { BADGES, CELEBRATIONS, DESIGNS, FLAGS, FOODS, NAME_COLORS, type DesignId } from "@/lib/rewards/card-designs";
import { FRAMES, type FrameId } from "@/lib/game/game-rules";

export type Slot = "design" | "color" | "badge" | "frame" | "fx";

/** `shelf`: la fila de la tienda donde sale (si no, la de su hueco). */
export type Item = { id: string; slot: Slot; ref: string; name: string; price: number; text: string; shelf?: string };

const design = (ref: DesignId, price: number, text: string, shelf?: string): Item => ({ id: `design:${ref}`, slot: "design", ref, name: DESIGNS[ref].name, price, text, shelf });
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
const flag = (code: string, price = 40): Item => ({
  id: `badge:f-${code}`,
  slot: "badge",
  ref: `f-${code}`,
  name: `${FLAGS[code].emoji} ${FLAGS[code].name}`,
  price,
  text: "Tu bandera junto a tu nombre: que se sepa de dónde eres.",
  shelf: "Tu país",
});
const food = (code: string, price: number): Item => ({
  id: `badge:c-${code}`,
  slot: "badge",
  ref: `c-${code}`,
  name: `${FOODS[code].emoji} ${FOODS[code].name}`,
  price,
  text: "Tu comida favorita junto a tu nombre. Discusiones garantizadas.",
  shelf: "Comida",
});
const frame = (ref: FrameId, price: number, shelf?: string): Item => ({
  id: `frame:${ref}`,
  slot: "frame",
  ref,
  name: FRAMES[ref].name,
  price,
  text: shelf ? "Tu foto con los colores de tu país." : "Un aro de color alrededor de tu foto.",
  shelf,
});
const fx = (ref: string, price: number, text: string): Item => ({ id: `fx:${ref}`, slot: "fx", ref, name: CELEBRATIONS[ref].name, price, text });
const kit = (ref: DesignId, price: number, text: string) => design(ref, price, text, "Camisetas de fútbol");

const ALL: Item[] = [
  // Celebraciones: lo que pasa cada vez que completas una lección
  fx("gol", 300, "Cada lección completada, un golazo: lluvia de balones y grito de narrador."),
  fx("ole", 250, "Abanicos, rosas y un «¡Olé!» que se oye hasta en Sevilla."),
  fx("andale", 250, "Tacos, nopales y piñatas. ¡Ándale, que vas volando!"),
  fx("che", 250, "Mate, asado y un «¡Che, qué crack!» para ti."),
  fx("chevere", 250, "Café, arepas y loros: todo bien chévere."),
  fx("bacan", 250, "Andes, vino y empanadas. ¡Bacán!"),
  fx("puravida", 250, "Perezosos, volcanes y la mejor filosofía de vida."),
  fx("wepa", 250, "Cocos, música y playa caribeña."),
  fx("gordo", 777, "Como si te tocara la lotería de Navidad cada vez que aprendes algo."),
  fx("telenovela", 400, "Drama, violines y rosas. Tu lección completada, en capítulo final."),
  fx("abuela", 350, "Tu abuela, orgullosísima, cada vez que completas una lección."),
  fx("reggaeton", 300, "Que suene el perreo cada vez que terminas una lección."),
  fx("billetes", 500, "Lluvia de billetes y un «¡Ka-ching!». Mentalidad de dinero."),
  fx("paella", 150, "Gambas, limón y paella cayendo del cielo."),
  fx("tacos", 150, "Tacos, burritos y aguacates. Sin servilleta."),
  fx("asado", 150, "Asado del domingo cayendo del cielo."),
  fx("confeti", 100, "Confeti de fiesta en cada lección."),
  fx("petalos", 150, "Pétalos de cerezo, como en Japón en primavera."),
  fx("gatitos", 150, "Gatitos. Porque sí."),
  fx("unicornios", 200, "Unicornios y arcoíris."),
  fx("cohetes", 200, "Cohetes despegando: ¡para arriba!"),
  fx("diamantes", 400, "Diamantes cayendo. Brilla."),
  // Tu país
  ...["es", "mx", "ar", "co", "cl", "pe", "ve", "uy", "ec", "bo", "py", "cr", "pa", "do", "pr", "cu", "gt", "sv", "hn", "ni", "ad", "us"].map((c) => flag(c)),
  frame("es", 200, "Tu país"),
  frame("mx", 200, "Tu país"),
  frame("ar", 200, "Tu país"),
  frame("co", 200, "Tu país"),
  frame("cl", 200, "Tu país"),
  frame("pe", 200, "Tu país"),
  frame("uy", 200, "Tu país"),
  frame("ve", 200, "Tu país"),
  // Camisetas de fútbol (para tu carta)
  kit("azulgrana", 450, "Rayas azul y grana para tu carta."),
  kit("merengue", 450, "Blanco impecable con detalles dorados."),
  kit("rojiblanca", 450, "Rayas rojas y blancas, de las de toda la vida."),
  kit("xeneize", 450, "Azul con la franja de oro en el pecho."),
  kit("bandaroja", 450, "Blanca con la banda roja cruzada."),
  kit("verdiblanca", 400, "Rayas verdes y blancas."),
  kit("albiceleste", 500, "Celeste y blanco, con alma de campeón del mundo."),
  kit("laroja", 500, "Roja con letras amarillas."),
  kit("amarilla", 500, "Amarilla con letras verdes: jogo bonito."),
  kit("tricolor", 450, "Amarillo, azul y rojo."),
  // Comida
  food("paella", 60),
  food("taco", 60),
  food("mate", 60),
  food("arepa", 60),
  food("empanada", 60),
  food("asado", 60),
  food("aguacate", 60),
  food("picante", 60),
  food("tortilla", 90),
  food("churro", 60),
  food("ceviche", 60),
  food("coco", 60),
  // Diseños de carta
  design("aurora", 300, "Luces del norte en azul, lila y rosa."),
  design("hielo", 300, "Blanco y azul glaciar."),
  design("sakura", 350, "Rosa de cerezo japonés."),
  design("oceano", 350, "Azul turquesa de mar caribeño."),
  design("atardecer", 400, "Atardecer de playa: morado, rosa y naranja."),
  design("selva", 350, "Verde selva amazónica."),
  design("nube", 300, "Cielo azul con nubes blancas."),
  design("neon", 400, "Negro con letras verde neón."),
  design("matrix", 500, "Código verde cayendo. ¿Pastilla roja o azul?"),
  design("lava", 400, "Rojo y naranja volcánico."),
  design("volcan", 500, "Negro con lava saliendo por abajo."),
  design("holograma", 700, "Iridiscente: cambia de color como un holograma."),
  design("ororosa", 600, "Oro rosa, elegante."),
  design("galaxia", 600, "Estrellas y nebulosas moradas."),
  design("oronegro", 900, "Negro con letras doradas. La más exclusiva."),
  // Color de tu nombre
  color("azul", 120),
  color("lima", 120),
  color("coral", 120),
  color("violeta", 120),
  color("menta", 120),
  color("naranja", 120),
  color("fucsia", 120),
  color("dorado", 350),
  color("ororosa", 400),
  color("fuego", 450),
  color("oceano", 450),
  color("galaxia", 500),
  color("arcoiris", 600),
  // Insignias
  badge("cohete", 80),
  badge("cerebro", 80),
  badge("rayo", 80),
  badge("diana", 80),
  badge("cafe", 80),
  badge("trebol", 80),
  badge("palmera", 100),
  badge("mundo", 100),
  badge("robot", 100),
  badge("cascos", 100),
  badge("claqueta", 100),
  badge("guitarra", 100),
  badge("surf", 100),
  badge("buho", 120),
  badge("fuego", 120),
  badge("leon", 150),
  badge("mago", 150),
  badge("unicornio", 200),
  badge("estrella", 200),
  badge("dragon", 250),
  badge("diamante", 300),
  badge("corona", 500),
  // Marcos de foto
  frame("neon", 250),
  frame("hielo", 250),
  frame("sakura", 250),
  frame("selva", 250),
  frame("fuego", 300),
  frame("ororosa", 350),
  frame("arcoiris", 450),
  frame("galaxia", 500),
  frame("diamante", 800),
];
/** Lo que se vende. Los diseños de la ficha ya no (la ficha se quitó: ahora cada alumno tiene su pasaporte y su nivel). */
export const ITEMS: Item[] = ALL.filter((i) => i.slot !== "design");


export const SLOT_NAMES: Record<Slot, string> = {
  fx: "¡Celebra cada lección!",
  design: "Diseños de carta",
  color: "Color de tu nombre",
  badge: "Insignias",
  frame: "Marcos de foto",
};

/** Las filas de la tienda, en orden: la de cada artículo es su `shelf` o la de su hueco. */
export const shelfOf = (i: Item) => i.shelf ?? SLOT_NAMES[i.slot];
export const SHELVES = [...new Set(ITEMS.map(shelfOf))];

/** Oferta del día: un artículo un 30 % más barato, el mismo para todos, cambia cada día. */
export const DEAL_OFF = 0.3;
export function dealOf(day: string): string {
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ITEMS[h % ITEMS.length].id;
}
export const priceOf = (item: Item, day: string) => (dealOf(day) === item.id ? Math.round(item.price * (1 - DEAL_OFF)) : item.price);
