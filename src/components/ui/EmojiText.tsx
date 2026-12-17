import { Fragment } from "react";
import Bola, { type BolaName } from "./Bola";
import { emojiBola, emojiRe } from "@/lib/core/emoji-bola";

/**
 * Pinta un texto que puede traer emojis: los que tienen icono de la escuela (moneda, racha, Paúnto,
 * sobre…) salen con ese icono al tamaño de la letra; los demás se quitan.
 */
export default function EmojiText({ text, size = 20, className = "-my-1 align-middle" }: { text: string; size?: number; className?: string }) {
  const re = emojiRe();
  const out: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const before = text.slice(last, m.index);
    const bola = emojiBola(m[0]);
    out.push(<Fragment key={`t${m.index}`}>{before}</Fragment>);
    if (bola) out.push(<Bola key={`b${m.index}`} name={bola} size={size} className={className} />);
    last = m.index + m[0].length;
    // Sin icono: se quita el emoji y el espacio que lo separaba («🎉 ¡Hola!» → «¡Hola!»)
    if (!bola && text[last] === " " && (m.index === 0 || before === "" || /\s$/.test(before))) last++;
  }
  out.push(<Fragment key="end">{text.slice(last)}</Fragment>);
  return <>{out}</>;
}

/** Solo el icono que corresponde a un emoji (o `fallback`, o nada si no tiene). */
export function EmojiIcon({ emoji, size = 24, className = "", fallback, flags = false }: { emoji?: string | null; size?: number; className?: string; fallback?: BolaName; flags?: boolean }) {
  // Las banderas de los países sí se dejan (con `flags`): son el país, no un adorno
  if (flags && emoji && /\p{Regional_Indicator}/u.test(emoji)) return <span className={className}>{emoji}</span>;
  const bola = emojiBola(emoji) ?? fallback;
  return bola ? <Bola name={bola} size={size} className={className} /> : null;
}
