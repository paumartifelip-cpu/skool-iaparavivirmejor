/**
 * Reglas del juego de la escuela (las usan el servidor y el navegador).
 *
 * 1. LA TIRADA: cada día a las 20:00 (hora de España) la escuela tira 2 dados.
 *    Cada cromo tiene un número del 2 al 12. Si sale el número de tu cromo, cobras.
 *    Los números raros pagan más; el 7, que sale mucho, paga poco.
 * 2. FAMILIAS: los cromos de la misma estantería son una familia. Cuantos más tengas de una familia,
 *    más produce cada uno (en la tirada y en lo que producen cada día).
 * 3. PIQUES: cartas de un solo uso para sacarle monedas a otro miembro. Solo tocan el monedero
 *    (nunca las monedas ganadas, ni la clasificación ni el nivel), y quien ha aprendido hoy está protegido.
 */

export const ROLL_HOUR = 20; // 20:00, hora de España
export const ROLL_TZ = "Europe/Madrid";

/** El número de dado de un cromo sale de su número en el álbum: #01 → 2, #02 → 3 … #11 → 12, #12 → 2… */
export function diceFor(albumNumber: number) {
  return 2 + ((albumNumber - 1) % 11);
}

/** De cuántas formas sale cada suma con 2 dados (de 36). */
export const WAYS: Record<number, number> = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

/** Monedas que paga un cromo (nivel 1, sin familia) cuando sale su número. */
export const PAY: Record<number, number> = { 2: 12, 3: 6, 4: 4, 5: 3, 6: 2, 7: 2, 8: 2, 9: 3, 10: 4, 11: 6, 12: 12 };

/** Probabilidad en palabras, para que se entienda sin matemáticas. */
export function chanceText(n: number) {
  const w = WAYS[n] ?? 0;
  if (w >= 5) return "sale mucho";
  if (w >= 3) return "sale a menudo";
  if (w === 2) return "sale poco";
  return "sale muy poco";
}

/** Multiplicador de familia según cuántos cromos de la misma estantería tienes. */
export function familyMult(owned: number) {
  if (owned >= 4) return 3;
  if (owned === 3) return 2;
  if (owned === 2) return 1.5;
  return 1;
}
export const FAMILY_STEPS = [
  { owned: 1, mult: 1 },
  { owned: 2, mult: 1.5 },
  { owned: 3, mult: 2 },
  { owned: 4, mult: 3 },
];
export const fmtMult = (m: number) => `×${String(m).replace(".", ",")}`;

/** Lo que paga un cromo en la tirada: número × nivel × holográfico × familia. */
export function rollPay(dice: number, level: number, holo: boolean, mult: number) {
  return Math.round((PAY[dice] ?? 0) * level * (holo ? 2 : 1) * mult);
}

// ---------- Cartas de pique ----------

export type PiqueKind = "foco" | "inspeccion" | "trato";

export const PIQUES: Record<
  PiqueKind,
  { emoji: string; name: string; price: number; short: string; how: string }
> = {
  foco: {
    emoji: "📺",
    name: "Foco mediático",
    price: 5,
    short: "Eliges a un miembro y te paga 10 monedas.",
    how: "Pagas 5, eliges a quien quieras y te da 10 de su monedero. Le llega un aviso para que te la devuelva.",
  },
  inspeccion: {
    emoji: "🏛️",
    name: "Inspección",
    price: 10,
    short: "El más rico de tu liga paga un 10 % y se reparte entre los demás.",
    how: "Pagas 10. Quien tenga más monedas guardadas en tu liga paga el 10 % de su monedero, y se reparte a partes iguales entre los demás de la liga (tú incluido).",
  },
  trato: {
    emoji: "🤝",
    name: "Trato",
    price: 5,
    short: "Cambias una copia repetida por la copia que te falta de otro miembro.",
    how: "Pagas 5. Das una copia que te sobra y te llevas una copia del cromo que quieres subir de nivel. Los dos acabáis con una copia que os sirve.",
  },
};

export const FOCO_TAKE = 10;
export const INSPECTION_PCT = 10;
export const PIQUES_PER_WEEK = 1;

// ---------- Consuelo y bienvenida (que nadie se queme) ----------

/** Si llevas 5 tiradas seguidas sin cobrar, la siguiente te da algo seguro. */
export const CONSOLATION_AFTER = 5;
export const CONSOLATION_COINS = 8;
/** Si vuelves tras 3 días o más sin entrar, regalo de bienvenida. */
export const WELCOME_DAYS = 3;
export const WELCOME_COINS = 25;

// ---------- Eventos de la semana (van rotando) ----------

export type EventCode = "dados" | "familia" | "rebajas" | "caos" | "paz";
export const EVENTS: { code: EventCode; emoji: string; name: string; text: string }[] = [
  { code: "dados", emoji: "🎲", name: "Semana de dados dobles", text: "Toda la semana, la tirada de las 20:00 paga el doble." },
  { code: "familia", emoji: "👨‍👩‍👧", name: "Semana de la familia", text: "Los cromos de una familia producen y cobran el doble." },
  { code: "rebajas", emoji: "🎁", name: "Semana de rebajas", text: "Los sobres de la tienda cuestan un 30 % menos." },
  { code: "caos", emoji: "😈", name: "Semana del caos", text: "Tienes 2 cartas de pique esta semana en vez de 1." },
  { code: "paz", emoji: "🕊️", name: "Semana de la paz", text: "No hay piques: todo el mundo está protegido." },
];
export const PACK_SALE = 0.7;

/** Lunes (UTC) de la semana de una fecha. */
export function mondayOf(d: Date) {
  const t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return t - ((new Date(t).getUTCDay() + 6) % 7) * 864e5;
}
const FIRST_MONDAY = Date.UTC(2026, 10, 30); // semana en que empezó el juego
export const weekIndex = (d = new Date()) => Math.round((mondayOf(d) - FIRST_MONDAY) / (7 * 864e5));
const mod = (a: number, n: number) => ((a % n) + n) % n;
export const eventAt = (d = new Date()) => EVENTS[mod(weekIndex(d), EVENTS.length)];

// ---------- Temporadas ----------

export const SEASON_WEEKS = 8;
const SEASON_NAMES = ["El despertar", "La fiebre del oro", "Los inventores", "La gran carrera", "El laboratorio", "La leyenda"];

export function seasonAt(d = new Date()) {
  const n = Math.floor(weekIndex(d) / SEASON_WEEKS) + 1;
  const start = FIRST_MONDAY + (n - 1) * SEASON_WEEKS * 7 * 864e5;
  const end = start + SEASON_WEEKS * 7 * 864e5;
  return { n, name: SEASON_NAMES[mod(n - 1, SEASON_NAMES.length)], start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}

/** Pase de temporada gratis: 30 escalones que se suben con las monedas que ganas aprendiendo y jugando. */
export const TIERS = 30;
export const TIER_POINTS = 40;
export const SEASON_PRIZES = [300, 200, 100];

export type TierReward =
  | { kind: "coins"; amount: number; label: string; emoji: string }
  | { kind: "pack"; pack: "normal" | "grande"; label: string; emoji: string }
  | { kind: "frame"; frame: FrameId; label: string; emoji: string }
  | { kind: "card"; label: string; emoji: string };

export type FrameId = "bronce" | "plata" | "oro" | "neon" | "fuego" | "arcoiris" | "sakura" | "hielo" | "galaxia" | "ororosa" | "diamante" | "selva" | "es" | "mx" | "ar" | "co" | "cl" | "pe" | "uy" | "ve";
export const FRAMES: Record<FrameId, { name: string; ring: string }> = {
  bronce: { name: "Marco de bronce", ring: "linear-gradient(135deg,#e0a370,#8a4f22,#e0a370)" },
  plata: { name: "Marco de plata", ring: "linear-gradient(135deg,#ffffff,#8e9aab,#e4ecf7)" },
  oro: { name: "Marco de oro", ring: "linear-gradient(135deg,#fff3b0,#d4a017,#ffcd2e,#a87800)" },
  // Del mercado
  neon: { name: "Marco neón", ring: "linear-gradient(135deg,#39ff9f,#00c2ff,#39ff9f)" },
  fuego: { name: "Marco de fuego", ring: "linear-gradient(135deg,#ffd23f,#ff5a2a,#c3133f,#ffb02e)" },
  arcoiris: { name: "Marco arcoíris", ring: "conic-gradient(#ff3b30,#ff9500,#ffcc00,#34c759,#0a84ff,#af52de,#ff3b30)" },
  sakura: { name: "Marco sakura", ring: "linear-gradient(135deg,#ffe1ee,#ff8fc1,#d94f8f,#ffe1ee)" },
  hielo: { name: "Marco de hielo", ring: "linear-gradient(135deg,#ffffff,#8fdcf5,#2f86b8,#e6faff)" },
  selva: { name: "Marco selva", ring: "linear-gradient(135deg,#b8ff6b,#3fae4a,#0b5a2a,#b8ff6b)" },
  ororosa: { name: "Marco oro rosa", ring: "linear-gradient(135deg,#fbe3d6,#e8a99a,#b76e79,#fbe3d6)" },
  galaxia: { name: "Marco galaxia", ring: "conic-gradient(#1d7bff,#7a2cff,#ff4fd8,#0a0420,#1d7bff)" },
  es: { name: "Marco España", ring: "linear-gradient(180deg,#c60b1e 0 25%,#ffc400 25% 75%,#c60b1e 75%)" },
  mx: { name: "Marco México", ring: "linear-gradient(90deg,#006847 0 33%,#ffffff 33% 66%,#ce1126 66%)" },
  ar: { name: "Marco Argentina", ring: "linear-gradient(180deg,#74acdf 0 33%,#ffffff 33% 66%,#74acdf 66%)" },
  co: { name: "Marco Colombia", ring: "linear-gradient(180deg,#fcd116 0 50%,#003893 50% 75%,#ce1126 75%)" },
  cl: { name: "Marco Chile", ring: "linear-gradient(180deg,#0039a6 0 50%,#ffffff 50% 75%,#d52b1e 75%)" },
  pe: { name: "Marco Perú", ring: "linear-gradient(90deg,#d91023 0 33%,#ffffff 33% 66%,#d91023 66%)" },
  uy: { name: "Marco Uruguay", ring: "repeating-linear-gradient(180deg,#ffffff 0 11%,#0038a8 11% 22%)" },
  ve: { name: "Marco Venezuela", ring: "linear-gradient(180deg,#ffcc00 0 33%,#00247d 33% 66%,#cf142b 66%)" },
  diamante: { name: "Marco diamante", ring: "conic-gradient(#ffffff,#b9f2ff,#ffffff,#d9c8ff,#ffffff,#b9f2ff,#ffffff)" },
};
/** Marcos que se ganan en el pase de temporada (escalón que los da). */
export const SEASON_FRAMES: Partial<Record<FrameId, number>> = { bronce: 8, plata: 16, oro: 24 };

export function tierReward(k: number): TierReward {
  if (k === TIERS) return { kind: "card", label: "Cromo de la temporada", emoji: "🌟" };
  if (k === 8) return { kind: "frame", frame: "bronce", label: FRAMES.bronce.name, emoji: "🖼️" };
  if (k === 16) return { kind: "frame", frame: "plata", label: FRAMES.plata.name, emoji: "🖼️" };
  if (k === 24) return { kind: "frame", frame: "oro", label: FRAMES.oro.name, emoji: "🖼️" };
  if (k % 5 === 0) return k === 10 || k === 20 ? { kind: "pack", pack: "grande", label: "Sobre grande", emoji: "🎁" } : { kind: "pack", pack: "normal", label: "Sobre", emoji: "🎴" };
  const amount = 10 + k * 2;
  return { kind: "coins", amount, label: `${amount} monedas`, emoji: "💰" };
}

// ---------- Tu ciudad ----------

export type BuildingId = "observatorio" | "fabrica" | "puerto" | "casino";
export const BUILDING_COST = [150, 400, 900]; // nivel 1, 2 y 3
export const BUILDINGS: Record<BuildingId, { emoji: string; name: string; what: string; levels: string[] }> = {
  observatorio: {
    emoji: "🔭",
    name: "Observatorio",
    what: "Tus cromos del 2 al 6 también cobran si su número sale en uno solo de los dados.",
    levels: ["Cobran la mitad", "Cobran lo normal", "Cobran el doble"],
  },
  fabrica: {
    emoji: "🏭",
    name: "Fábrica",
    what: "Cada uno de tus cromos produce más monedas al día.",
    levels: ["+1 al día por cromo", "+2 al día por cromo", "+3 al día por cromo"],
  },
  puerto: {
    emoji: "⛵",
    name: "Puerto",
    what: "Tu cofre gratis se carga antes.",
    levels: ["Cada 3 horas", "Cada 2 h 30 min", "Cada 2 horas"],
  },
  casino: {
    emoji: "🎰",
    name: "Casino",
    what: "Repites tu tirada con tus propios dados. Si sale mejor, cobras la diferencia.",
    levels: ["Una vez cada 3 días", "Una vez cada 2 días", "Una vez al día"],
  },
};
export const OBSERVATORY_MULT = [0, 0.5, 1, 2];
export const FACTORY_BONUS = [0, 1, 2, 3];
export const PORT_HOURS = [4, 3, 2.5, 2];
export const CASINO_DAYS = [0, 3, 2, 1];

// ---------- Desbloquear poco a poco ----------

export type FeatureId = "tirada" | "familias" | "piques" | "sobres" | "ciudad" | "pandillas";
export const FEATURES: { id: FeatureId; emoji: string; name: string; when: string; news: string; href: string }[] = [
  { id: "tirada", emoji: "🎲", name: "La tirada", when: "Con tu primer cromo", news: "Tus cromos ya juegan en la tirada de las 20:00.", href: "/juego/tirada" },
  { id: "familias", emoji: "👨‍👩‍👧", name: "Las familias", when: "Con 2 cromos de la misma familia", news: "Tus cromos de la misma familia ya pagan más.", href: "/juego/familias" },
  { id: "piques", emoji: "⚡", name: "Cartas de pique", when: "Al llegar al nivel 3", news: "Ya puedes usar cartas de pique.", href: "/juego/piques" },
  { id: "sobres", emoji: "🎴", name: "Sobres y subir de nivel", when: "En tu 2.ª semana", news: "Ya puedes comprar sobres y subir tus cromos de nivel.", href: "/tienda" },
  { id: "ciudad", emoji: "🏙️", name: "Ciudades", when: "Cuando tu equipo conquiste un país", news: "Tu equipo ha conquistado un país: ya puedes comprar ciudades que te dan ventajas.", href: "/juego/ciudad" },
  { id: "pandillas", emoji: "👥", name: "Las pandillas", when: "En tu primer mes", news: "Ya puedes crear o unirte a una pandilla.", href: "/juego/pandillas" },
];

// ---------- Pandillas ----------

export const GANG_MAX = 10;
export const GANG_GOAL_PER_MEMBER = 10; // lecciones por miembro en la semana
export const GANG_GOAL_MIN = 20;
export const GANG_WEEK_PRIZE = 40; // monedas para cada miembro de la pandilla ganadora
export const GANG_EMOJIS = ["🦊", "🐺", "🦁", "🐉", "🦅", "🐙", "🚀", "⚡", "🔥", "🌵", "🍕", "👾"];
export const gangGoal = (members: number) => Math.max(GANG_GOAL_MIN, members * GANG_GOAL_PER_MEMBER);
