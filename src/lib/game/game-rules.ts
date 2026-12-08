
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

/** Marcos de foto: los del pasaporte se ganan subiendo de nivel (LEVEL_FRAMES, en vm-rules); los demás se compran. */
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
// ---------- Desbloquear poco a poco ----------

export type FeatureId = "ciudad";
export const FEATURES: { id: FeatureId; emoji: string; name: string; when: string; news: string; href: string }[] = [
  { id: "ciudad", emoji: "🏙️", name: "Ciudades", when: "Cuando tu equipo conquiste un país", news: "En cada país que conquiste tu equipo podrás comprar sus ciudades: te dan monedas cada día.", href: "/juego/ciudad" },
];

