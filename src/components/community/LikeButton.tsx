"use client";

import { useOptimistic, useTransition } from "react";
import { toggleLike } from "@/lib/core/client-actions";
import { burst, haptic, sounds } from "@/lib/core/fx";

export default function LikeButton({
  kind,
  id,
  count,
  liked,
  own,
  small,
}: {
  kind: "post" | "comment";
  id: string;
  count: number;
  liked: boolean;
  own?: boolean;
  small?: boolean;
}) {
  const [state, setState] = useOptimistic({ count, liked });
  const [, start] = useTransition();
  function click(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (own) return;
    const before = state;
    if (!state.liked) {
      burst(e.currentTarget, { emoji: ["⭐", "✨", "+1"], count: 8, spread: 42, size: 6 });
      sounds.pop();
      haptic(10);
    }
    start(async () => {
      setState({ liked: !state.liked, count: state.count + (state.liked ? -1 : 1) });
      try {
        await toggleLike(kind, id);
      } catch (err) {
        setState(before);
        alert((err as Error).message);
      }
    });
  }
  const n = state.count;
  return (
    <button
      onClick={click}
      title={own ? "Es tuyo: los Paúntos te los dan los demás" : state.liked ? "Quitar tu Paúnto" : "Dar un Paúnto a quien lo ha escrito"}
      className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 ${small ? "text-[13px]" : "text-[15px]"} ${
        state.liked ? "bg-[#fff4d6] font-semibold text-[#9a6700]" : "text-mute"
      } ${own ? "cursor-default" : state.liked ? "hover:bg-[#ffeeb8]" : "hover:bg-black/[.05] hover:text-ink"}`}
    >
      <span className={`grid place-items-center rounded-full font-bold ${small ? "h-4 min-w-4 px-1 text-[10px]" : "h-5 min-w-5 px-1 text-[11px]"} ${state.liked ? "bg-[#f5b400] text-white" : "border border-current"}`}>
        +1
      </span>
      {own ? (n > 0 ? `${n} ${n === 1 ? "Paúnto" : "Paúntos"}` : small ? null : "Paúntos") : state.liked ? "Paúnto dado" : "Dar Paúnto"}
      {!own && n > 0 && <span className="tabular-nums opacity-70">· {n}</span>}
    </button>
  );
}
