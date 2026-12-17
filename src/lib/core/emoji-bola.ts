import type { BolaName } from "@/components/ui/Bola";

/**
 * Los emojis del sistema ya no se pintan: los que tienen su icono de la escuela (moneda, racha,
 * Paúnto, sobre, cofre…) se cambian por ese icono y los demás se quitan. Los datos pueden seguir
 * guardando el emoji; esto se usa solo al pintar.
 */
export const EMOJI_BOLA: Record<string, BolaName> = {
  "🔥": "o-racha",
  "🪙": "o-monedas",
  "💰": "o-monedas",
  "⭐": "o-pauntos",
  "🌟": "o-pauntos",
  "🎁": "o-sobre",
  "📦": "o-cofre",
  "🧰": "o-cofre",
  "⚔": "o-ataque",
  "🗡": "o-ataque",
  "🛡": "o-escudo",
  "🏆": "o-trofeo",
  "👑": "o-trofeo",
  "🥚": "huevo",
  "🔒": "bloqueado",
  "🔓": "bloqueado",
  "🛂": "pasaporte",
  "🎴": "album",
  "🃏": "album",
  "🏅": "logros",
  "🎯": "objetivos",
  "📅": "calendario",
  "🗓": "calendario",
  "🛒": "tienda",
  "👥": "miembros",
  "💬": "comunidad",
  "🎓": "cursos",
  "📚": "cursos",
  "📘": "cursos",
  "🌍": "juego",
  "🎮": "juego",
  "🏠": "inicio",
};

/** Un emoji entero (con su selector de variante, tono de piel o unión ZWJ). */
const EMOJI_SRC = "(?:\\p{Emoji_Presentation}|\\p{Extended_Pictographic}\\uFE0F)(?:\\uFE0F|\\p{Emoji_Modifier}|\\u200D\\p{Extended_Pictographic}\\uFE0F?)*";
export const emojiRe = () => new RegExp(EMOJI_SRC, "gu");

/** El icono de la escuela que corresponde a un emoji, si lo hay. */
export function emojiBola(e?: string | null): BolaName | undefined {
  if (!e) return undefined;
  const base = e.replace(/[️‍]/g, "").trim();
  return EMOJI_BOLA[base] ?? EMOJI_BOLA[[...base][0] ?? ""];
}

/** ¿Es (solo) un emoji? */
export const isEmoji = (s: string) => new RegExp(`^(?:${EMOJI_SRC})+$`, "u").test(s.trim());

/** El texto sin emojis («🔥 2 días» → «2 días»). */
export function noEmoji(s: string): string {
  return s
    .replace(emojiRe(), "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/^\s+|\s+$/g, "")
    .replace(/\s+([!?.,:;)»])/g, "$1");
}
