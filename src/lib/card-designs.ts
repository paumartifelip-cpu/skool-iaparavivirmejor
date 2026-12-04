import type { CSSProperties } from "react";

/**
 * Tu carta de alumno (como la carta de un jugador): aspecto de cada categoría y de cada diseño.
 * Se usa en el servidor y en el navegador.
 */

export type StatKey = "con" | "cur" | "tes" | "com" | "ayu" | "col";

export const STATS: { key: StatKey; code: string; name: string; how: string; role: string }[] = [
  { key: "con", code: "CON", name: "Constancia", how: "Días que entras en los últimos 30", role: "Constante" },
  { key: "cur", code: "CUR", name: "Cursos", how: "Lecciones que has completado", role: "Estudioso" },
  { key: "tes", code: "TES", name: "Tests", how: "Tests aprobados (los plenos cuentan doble)", role: "Cerebro" },
  { key: "com", code: "COM", name: "Comunidad", how: "Publicaciones y comentarios", role: "Social" },
  { key: "ayu", code: "AYU", name: "Ayuda", how: "«Me gusta» que te dan los demás", role: "Mentor" },
  { key: "col", code: "COL", name: "Colección", how: "Cromos, sus niveles y los holográficos", role: "Coleccionista" },
];

export type Tier = "bronce" | "plata" | "oro" | "elite";

export const TIERS: Record<Tier, { name: string; min: number; bg: string; ink: string; line: string; glow: string }> = {
  bronce: {
    name: "Bronce",
    min: 0,
    bg: "linear-gradient(160deg,#f0c49e 0%,#c07c4c 38%,#8a4f28 70%,#5e3216 100%)",
    ink: "#2a1405",
    line: "rgba(42,20,5,.25)",
    glow: "rgba(192,124,76,.55)",
  },
  plata: {
    name: "Plata",
    min: 60,
    bg: "linear-gradient(160deg,#ffffff 0%,#d3d9e0 35%,#9aa4b0 70%,#6b7582 100%)",
    ink: "#141a22",
    line: "rgba(20,26,34,.22)",
    glow: "rgba(170,185,205,.7)",
  },
  oro: {
    name: "Oro",
    min: 75,
    bg: "linear-gradient(160deg,#fff6c4 0%,#f5cf4a 32%,#d49a0c 66%,#9a6a00 100%)",
    ink: "#2a1d00",
    line: "rgba(42,29,0,.25)",
    glow: "rgba(245,190,40,.75)",
  },
  elite: {
    name: "Élite",
    min: 85,
    bg: "radial-gradient(circle at 70% 20%,#7b3cff 0%,transparent 55%),linear-gradient(160deg,#25124f 0%,#120a2e 55%,#05030f 100%)",
    ink: "#ffe08a",
    line: "rgba(255,224,138,.3)",
    glow: "rgba(150,80,255,.8)",
  },
};

export function tierFor(media: number): Tier {
  if (media >= TIERS.elite.min) return "elite";
  if (media >= TIERS.oro.min) return "oro";
  if (media >= TIERS.plata.min) return "plata";
  return "bronce";
}

/** Diseños especiales: se compran en el mercado, se ganan en retos o siendo alumno de la semana. */
export type DesignId = "aurora" | "neon" | "hielo" | "lava" | "galaxia" | "oronegro" | "coleccionista" | "semana";

export const DESIGNS: Record<DesignId, { name: string; bg: string; ink: string; line: string; glow: string; label?: string }> = {
  aurora: {
    name: "Aurora",
    bg: "radial-gradient(circle at 20% 15%,#5ef2ff 0%,transparent 45%),radial-gradient(circle at 85% 80%,#ff4fd8 0%,transparent 50%),linear-gradient(160deg,#2a2fd6,#5a16b8 60%,#1a0752)",
    ink: "#ffffff",
    line: "rgba(255,255,255,.3)",
    glow: "rgba(120,90,255,.8)",
  },
  neon: {
    name: "Neón",
    bg: "linear-gradient(160deg,#0b0b14,#141432 60%,#0b0b14)",
    ink: "#39ff9f",
    line: "rgba(57,255,159,.35)",
    glow: "rgba(57,255,159,.75)",
  },
  hielo: {
    name: "Hielo",
    bg: "radial-gradient(circle at 75% 10%,#ffffff 0%,transparent 40%),linear-gradient(160deg,#e6faff,#8fdcf5 45%,#2f86b8 100%)",
    ink: "#06304a",
    line: "rgba(6,48,74,.25)",
    glow: "rgba(110,210,245,.8)",
  },
  lava: {
    name: "Lava",
    bg: "radial-gradient(circle at 30% 90%,#ffb02e 0%,transparent 45%),linear-gradient(160deg,#ff5a2a,#c3133f 50%,#3a0510 100%)",
    ink: "#fff4e0",
    line: "rgba(255,244,224,.3)",
    glow: "rgba(255,80,40,.8)",
  },
  galaxia: {
    name: "Galaxia",
    bg: "radial-gradient(1px 1px at 20% 30%,#fff 50%,transparent 51%),radial-gradient(1.5px 1.5px at 70% 15%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 40% 70%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 85% 55%,#fff 50%,transparent 51%),radial-gradient(circle at 60% 40%,#7a2cff 0%,transparent 50%),radial-gradient(circle at 25% 80%,#1d7bff 0%,transparent 45%),linear-gradient(160deg,#0a0420,#05020f)",
    ink: "#ffffff",
    line: "rgba(255,255,255,.28)",
    glow: "rgba(122,44,255,.85)",
  },
  oronegro: {
    name: "Oro negro",
    bg: "linear-gradient(160deg,#2b2412 0%,#0d0b06 45%,#000 100%)",
    ink: "#f5cf4a",
    line: "rgba(245,207,74,.35)",
    glow: "rgba(245,207,74,.7)",
  },
  coleccionista: {
    name: "Coleccionista",
    bg: "radial-gradient(circle at 80% 15%,#b6ffda 0%,transparent 40%),linear-gradient(160deg,#18c98a,#0b7a5a 55%,#04362a 100%)",
    ink: "#ffffff",
    line: "rgba(255,255,255,.3)",
    glow: "rgba(24,201,138,.8)",
  },
  semana: {
    name: "Alumno de la semana",
    bg: "radial-gradient(circle at 50% 0%,rgba(255,215,100,.35) 0%,transparent 55%),linear-gradient(160deg,#1c1c1c 0%,#0a0a0a 60%,#000 100%)",
    ink: "#ffd76a",
    line: "rgba(255,215,106,.35)",
    glow: "rgba(255,200,60,.85)",
    label: "ALUMNO DE LA SEMANA",
  },
};

export type CardLook = { name: string; bg: string; ink: string; line: string; glow: string; label?: string };

/** Lo que se ve: el diseño especial que lleva puesto o, si no, el de su categoría. */
export function lookFor(tier: Tier, design: string | null | undefined): CardLook {
  if (design && Object.hasOwn(DESIGNS, design)) return DESIGNS[design as DesignId];
  return TIERS[tier];
}

/** Colores de nombre (mercado). */
export const NAME_COLORS: Record<string, { name: string; css: CSSProperties }> = {
  azul: { name: "Azul eléctrico", css: { color: "#0a6cff" } },
  lima: { name: "Verde lima", css: { color: "#1fa84f" } },
  coral: { name: "Coral", css: { color: "#ff4d5e" } },
  dorado: {
    name: "Dorado",
    css: { backgroundImage: "linear-gradient(90deg,#c08a00,#f2c230,#b07a00)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" },
  },
  arcoiris: {
    name: "Arcoíris",
    css: {
      backgroundImage: "linear-gradient(90deg,#ff3b30,#ff9500,#ffcc00,#34c759,#0a84ff,#af52de)",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
    },
  },
};

/** Insignias junto al nombre (mercado). */
export const BADGES: Record<string, { name: string; emoji: string }> = {
  cohete: { name: "Cohete", emoji: "🚀" },
  cerebro: { name: "Cerebro", emoji: "🧠" },
  fuego: { name: "Fuego", emoji: "🔥" },
  unicornio: { name: "Unicornio", emoji: "🦄" },
  diamante: { name: "Diamante", emoji: "💎" },
  corona: { name: "Corona", emoji: "👑" },
};
