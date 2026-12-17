"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { toggleLike } from "@/lib/core/client-actions";
import { burst, haptic, sounds } from "@/lib/core/fx";
import Bola from "@/components/ui/Bola";

export default function LikeButton({
  kind,
  id,
  count,
  liked,
  own,
  small,
  plain = false,
}: {
  kind: "post" | "comment";
  id: string;
  count: number;
  liked: boolean;
  own?: boolean;
  small?: boolean;
  /** Móvil: solo texto gris, «Me gusta · 14» (sin píldora ni icono) */
  plain?: boolean;
}) {
  const [state, setState] = useOptimistic({ count, liked });
  const [, start] = useTransition();
  // Animaciones: «fx» se cambia en cada clic para que la animación vuelva a empezar
  const [fx, setFx] = useState<{ k: number; kind: "dar" | "tuyo" } | null>(null);
  // Un doble toque daba «Me gusta» y lo quitaba al momento (y avisaba dos veces al autor): solo cuenta el primero
  const lastTap = useRef(0);
  function click(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const t = performance.now();
    if (t - lastTap.current < 700) return;
    lastTap.current = t;
    if (own) {
      setFx({ k: Date.now(), kind: "tuyo" });
      haptic(20);
      return;
    }
    const before = state;
    if (!state.liked) {
      setFx({ k: Date.now(), kind: "dar" });
      burst(e.currentTarget, { emoji: ["⭐", "✨", "⭐"], count: 14, spread: 70, size: 8 });
      sounds.coins();
      haptic(15);
    } else setFx(null);
    start(async () => {
      setState({ liked: !state.liked, count: state.count + (state.liked ? -1 : 1) });
      try {
        await toggleLike(kind, id);
      } catch (err) {
        setState(before);
        setFx(null);
        alert((err as Error).message);
      }
    });
  }
  const n = state.count;
  // Móvil: el botón va pegado a la izquierda de la tarjeta; el letrero sube desde ahí (centrado se cortaba)
  const pop =
    fx?.kind === "dar" ? (
      <span aria-hidden className="pt-float-l pointer-events-none absolute bottom-full left-0 z-10 whitespace-nowrap rounded-full bg-[#f5b400] px-3 py-1 text-[14px] font-bold text-white shadow-[0_6px_18px_rgba(245,180,0,.45)]">
        +1 Paúnto <Bola name="o-pauntos" size={18} className="-my-1 align-middle" /> y +1 moneda
      </span>
    ) : fx?.kind === "tuyo" ? (
      <span role="status" className="pt-hint pointer-events-none absolute bottom-full left-0 z-10 mb-2 w-max max-w-[min(260px,calc(100vw-80px))] whitespace-normal rounded-xl bg-ink px-3 py-2 text-left text-[13px] font-medium leading-snug text-white shadow-lg">
        Es tuya: los Paúntos (y las monedas) te los dan los demás
      </span>
    ) : null;
  if (plain)
    return (
      <button
        key={fx?.k}
        onClick={click}
        aria-pressed={state.liked}
        className={`relative flex min-h-12 items-center whitespace-nowrap [font-size:15px] ${fx?.kind === "dar" ? "pt-pop" : fx?.kind === "tuyo" ? "pt-shake" : ""} ${state.liked ? "font-bold text-[#d4500c]" : "font-medium text-[#6b7080]"}`}
      >
        {state.liked ? "Te gusta" : "Me gusta"}
        {n > 0 && <span className="tabular-nums">&nbsp;·&nbsp;{n}</span>}
        {pop}
      </button>
    );
  return (
    <button
      key={fx?.k}
      onClick={click}
      title={own ? "Es tuyo: los Paúntos y las monedas te los dan los demás" : state.liked ? "Quitar tu Paúnto" : "Dar un Paúnto a quien lo ha escrito: le suma 1 Paúnto y 1 moneda"}
      className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 max-sm:min-h-12 max-sm:px-2.5 sm:px-2.5 ${fx?.kind === "dar" ? "pt-pop" : fx?.kind === "tuyo" ? "pt-shake" : ""} ${small ? "text-[13px]" : "text-[14px] sm:text-[15px]"} ${
        state.liked ? "bg-[#fff4d6] font-semibold text-[#9a6700] max-sm:bg-transparent" : "text-mute"
      } ${own ? "cursor-default" : state.liked ? "hover:bg-[#ffeeb8]" : "hover:bg-black/[.05] hover:text-ink"}`}
    >
      <span className={`grid place-items-center rounded-full font-bold ${small ? "h-4 min-w-4 px-1 text-[10px]" : "h-5 min-w-5 px-1 text-[11px]"} ${state.liked ? "bg-[#f5b400] text-white" : "border border-current"}`}>
        +1
      </span>
      {/* En el móvil, discreto: el +1 y el número (el texto, para lectores de pantalla) */}
      <span className="max-sm:sr-only">
        {own ? (n > 0 ? `${n} ${n === 1 ? "Paúnto" : "Paúntos"}` : small ? null : "Paúntos") : state.liked ? "Paúnto dado" : "Dar Paúnto"}
      </span>
      {!own && n > 0 && <span className="tabular-nums opacity-70 max-sm:opacity-100"><span className="max-sm:hidden">· </span>{n}</span>}
      {own && n > 0 && <span className="tabular-nums sm:hidden">{n}</span>}
      {fx?.kind === "dar" && (
        <span aria-hidden className="pt-float pointer-events-none absolute bottom-full left-1/2 whitespace-nowrap rounded-full bg-[#f5b400] px-3 py-1 text-[14px] font-bold text-white shadow-[0_6px_18px_rgba(245,180,0,.45)]">
          +1 Paúnto <Bola name="o-pauntos" size={18} className="-my-1 align-middle" /> y +1 moneda
        </span>
      )}
      {fx?.kind === "tuyo" && (
        <span role="status" className="pt-hint pointer-events-none absolute bottom-full left-0 z-10 mb-2 w-max max-w-[min(260px,calc(100vw-80px))] whitespace-normal rounded-xl bg-ink px-3 py-2 text-left text-[13px] font-medium leading-snug text-white shadow-lg">
          Es tuya: los Paúntos (y las monedas) te los dan los demás
        </span>
      )}
    </button>
  );
}
