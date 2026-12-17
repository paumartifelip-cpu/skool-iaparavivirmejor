/**
 * Cómo se celebra cada país al conquistarlo (pantalla de La vuelta al mundo).
 * Un solo motor (ConquestShow) y aquí, por país, sus colores (los de la bandera) y 1–3 dibujos.
 * Los países sin ficha propia usan los colores de su continente y la brújula y las montañas.
 */
import type { ContinentId } from "@/lib/game/world-rules";

export type IconId =
  | "sun" | "risingSun" | "torii" | "fuji" | "mountains" | "eiffel" | "colosseum" | "pisa" | "stepPyramid" | "cactus"
  | "pyramids" | "palm" | "waves" | "guitar" | "fan" | "obelisk" | "mate" | "coffee" | "moai" | "star"
  | "redeemer" | "skyline" | "mapleLeaf" | "bigBen" | "windmill" | "tulip" | "columns" | "caravel" | "tajMahal" | "pagoda"
  | "greatWall" | "operaHouse" | "onionDome" | "crescent" | "archway" | "volcano" | "ship" | "waterfall" | "lighthouse" | "compass"
  | "football" | "lotus";

export type ConquestTheme = {
  /** Colores de la bandera, del más importante al que menos. */
  palette: string[];
  /** 1–3 dibujos de línea. */
  icons: IconId[];
  /** Ficha propia (no la genérica del continente). */
  custom: boolean;
};

const W = "#ffffff";

const THEMES: Record<string, Omit<ConquestTheme, "custom">> = {
  // España y Latinoamérica (casi todos los alumnos)
  ES: { palette: ["#c60b1e", "#ffc400"], icons: ["fan", "guitar", "sun"] },
  MX: { palette: ["#006847", W, "#ce1126"], icons: ["stepPyramid", "cactus", "sun"] },
  AR: { palette: ["#74acdf", W, "#f6b40e"], icons: ["obelisk", "mate", "sun"] },
  CO: { palette: ["#fcd116", "#003893", "#ce1126"], icons: ["coffee", "mountains", "sun"] },
  CL: { palette: ["#0039a6", W, "#d52b1e"], icons: ["moai", "mountains", "star"] },
  PE: { palette: ["#d91023", W], icons: ["mountains", "sun", "stepPyramid"] },
  VE: { palette: ["#ffcc00", "#00247d", "#cf142b"], icons: ["waterfall", "mountains", "star"] },
  CU: { palette: ["#002a8f", W, "#cf142b"], icons: ["palm", "star", "waves"] },
  DO: { palette: ["#002d62", "#ce1126", W], icons: ["palm", "sun", "waves"] },
  PR: { palette: ["#ed0a3f", W, "#0050f0"], icons: ["lighthouse", "palm", "star"] },
  EC: { palette: ["#ffdd00", "#034ea2", "#ed1c24"], icons: ["volcano", "sun", "waves"] },
  BO: { palette: ["#d52b1e", "#f9e300", "#007934"], icons: ["mountains", "sun", "star"] },
  UY: { palette: [W, "#0038a8", "#fcd116"], icons: ["sun", "mate", "waves"] },
  PY: { palette: ["#d52b1e", W, "#0038a8"], icons: ["star", "waterfall", "sun"] },
  GT: { palette: ["#4997d0", W], icons: ["stepPyramid", "volcano"] },
  CR: { palette: ["#002b7f", W, "#ce1126"], icons: ["volcano", "palm", "waves"] },
  PA: { palette: ["#da121a", "#072357", W], icons: ["ship", "waves", "star"] },
  HN: { palette: ["#0073cf", W], icons: ["stepPyramid", "palm", "waves"] },
  SV: { palette: ["#0047ab", W], icons: ["volcano", "waves", "sun"] },
  NI: { palette: ["#0067c6", W], icons: ["volcano", "waves", "sun"] },
  BR: { palette: ["#009c3b", "#ffdf00", "#002776"], icons: ["redeemer", "football", "palm"] },
  // Los grandes del resto del mundo
  US: { palette: ["#3c3b6e", W, "#b22234"], icons: ["skyline", "star", "waves"] },
  CA: { palette: ["#d80621", W], icons: ["mapleLeaf", "mountains"] },
  FR: { palette: ["#0055a4", W, "#ef4135"], icons: ["eiffel", "sun"] },
  IT: { palette: ["#009246", W, "#ce2b37"], icons: ["colosseum", "pisa", "sun"] },
  PT: { palette: ["#006600", "#ff0000", "#ffcc00"], icons: ["caravel", "waves", "lighthouse"] },
  GB: { palette: ["#012169", W, "#c8102e"], icons: ["bigBen", "waves"] },
  DE: { palette: ["#1a1a1a", "#dd0000", "#ffce00"], icons: ["columns", "mountains"] },
  GR: { palette: ["#0d5eaf", W], icons: ["columns", "waves", "sun"] },
  NL: { palette: ["#ae1c28", W, "#21468b"], icons: ["windmill", "tulip", "waves"] },
  JP: { palette: [W, "#bc002d"], icons: ["torii", "risingSun", "fuji"] },
  CN: { palette: ["#de2910", "#ffde00"], icons: ["greatWall", "pagoda", "star"] },
  IN: { palette: ["#ff9933", W, "#138808"], icons: ["tajMahal", "lotus", "sun"] },
  EG: { palette: ["#ce1126", W, "#1a1a1a"], icons: ["pyramids", "sun", "waves"] },
  MA: { palette: ["#c1272d", "#006233"], icons: ["archway", "star", "sun"] },
  AU: { palette: ["#012169", W, "#e4002b"], icons: ["operaHouse", "sun", "waves"] },
  JM: { palette: ["#009b3a", "#fed100", "#1a1a1a"], icons: ["palm", "sun", "waves"] },
  TR: { palette: ["#e30a17", W], icons: ["crescent", "archway", "star"] },
  RU: { palette: [W, "#0039a6", "#d52b1e"], icons: ["onionDome", "star"] },
};

/** Colores por continente para los demás países. */
const BY_CONTINENT: Record<ContinentId, string[]> = {
  EU: ["#2f6fdf", W, "#f2c230"],
  AS: ["#d6332a", "#f5b81c", W],
  AF: ["#e07b1f", "#2e9a4f", "#f5d04a"],
  NA: ["#1f6fd1", W, "#e3423a"],
  SA: ["#1f9a55", "#f5cf2a", "#2563c9"],
  OC: ["#0d8fb0", W, "#f2b33d"],
};

export function conquestTheme(id: string, continent: ContinentId): ConquestTheme {
  const t = THEMES[id];
  if (t) return { ...t, custom: true };
  return { palette: BY_CONTINENT[continent], icons: ["compass", "mountains"], custom: false };
}

/** Los países con ficha propia (para la página de prueba del panel). */
export const CUSTOM_THEMES = Object.keys(THEMES);

/** «¡Jamaica es de tu equipo!» / «¡Estados Unidos son de tu equipo!» */
export function conquestCaption(name: string) {
  const plural = /^(Estados|Países|Emiratos|Islas) /.test(name) || /^(Bahamas|Maldivas|Comoras|Seychelles|Malvinas|Bermudas)$/.test(name);
  return `¡${name} ${plural ? "son" : "es"} de tu equipo!`;
}
