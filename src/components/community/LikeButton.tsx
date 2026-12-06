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
      burst(e.currentTarget, { emoji: ["💛", "✨", "👍"], count: 8, spread: 42, size: 6 });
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
  return (
    <button
      onClick={click}
      title={own ? "Es tuyo: los «me gusta» los dan los demás" : state.liked ? "Quitar «me gusta»" : "Me gusta"}
      className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 ${small ? "text-[13px]" : "text-[15px]"} ${
        state.liked ? "font-bold text-[#0071e3]" : "text-mute"
      } ${own ? "cursor-default" : "hover:bg-page"}`}
    >
      <svg viewBox="0 0 24 24" className={small ? "h-4 w-4" : "h-5 w-5"} fill={state.liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8">
        <path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3Zm0 0 4-7a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2.3l-1.3 7A2 2 0 0 1 17.7 21H7" strokeLinejoin="round" />
      </svg>
      {state.count > 0 && state.count}
    </button>
  );
}
