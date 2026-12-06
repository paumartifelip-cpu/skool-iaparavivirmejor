
/** Si vuelves tras 3 días o más sin entrar, regalo de bienvenida. */
export const WELCOME_DAYS = 3;
export const WELCOME_COINS = 25;

/** Lunes (UTC) de la semana de una fecha. */
export function mondayOf(d: Date) {
  const t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return t - ((new Date(t).getUTCDay() + 6) % 7) * 864e5;
}
const FIRST_MONDAY = Date.UTC(2026, 10, 30); // semana en que empezó el juego
export const weekIndex = (d = new Date()) => Math.round((mondayOf(d) - FIRST_MONDAY) / (7 * 864e5));
const mod = (a: number, n: number) => ((a % n) + n) % n;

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
  if (k === TIERS) return { kind: "card", label: "Personaje de la temporada", emoji: "🌟" };
  if (k === 8) return { kind: "frame", frame: "bronce", label: FRAMES.bronce.name, emoji: "🖼️" };
  if (k === 16) return { kind: "frame", frame: "plata", label: FRAMES.plata.name, emoji: "🖼️" };
  if (k === 24) return { kind: "frame", frame: "oro", label: FRAMES.oro.name, emoji: "🖼️" };
  if (k % 5 === 0) return k === 10 || k === 20 ? { kind: "pack", pack: "grande", label: "Sobre grande", emoji: "🎁" } : { kind: "pack", pack: "normal", label: "Sobre", emoji: "🎴" };
  const amount = 10 + k * 2;
  return { kind: "coins", amount, label: `${amount} monedas`, emoji: "💰" };
}

// ---------- Desbloquear poco a poco ----------

export type FeatureId = "ciudad";
export const FEATURES: { id: FeatureId; emoji: string; name: string; when: string; news: string; href: string }[] = [
  { id: "ciudad", emoji: "🏙️", name: "Ciudades", when: "Cuando tu equipo conquiste un país", news: "En cada país que conquiste tu equipo podrás comprar sus ciudades: te dan monedas cada día.", href: "/juego/ciudad" },
];

