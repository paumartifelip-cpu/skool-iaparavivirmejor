"use client";

import { useState, useTransition } from "react";
import { toggleWatchlist } from "@/lib/core/client-actions";

/** Añade o quita la serie de «Mi lista». */
export default function WatchlistButton({ courseId, inList, variant }: { courseId: string; inList: boolean; variant: "wide" | "round" }) {
  const [on, setOn] = useState(inList);
  const [pending, start] = useTransition();
  const click = () =>
    start(async () => {
      setOn(!on);
      try {
        setOn(await toggleWatchlist(courseId));
      } catch {
        setOn(on);
      }
    });
  const label = on ? "Quitar de Mi lista" : "Añadir a Mi lista";
  const icon = on ? (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );

  if (variant === "round")
    return (
      <button
        type="button"
        onClick={click}
        disabled={pending}
        aria-label={label}
        title={label}
        className="grid h-11 w-11 place-items-center rounded-full border-2 border-white/60 bg-[#2a2a2a]/60 text-white transition hover:border-white disabled:opacity-70"
      >
        {icon}
      </button>
    );
  return (
    <button
      type="button"
      onClick={click}
      disabled={pending}
      title={label}
      className="flex items-center gap-2 rounded-md bg-white/20 px-5 py-2.5 text-[17px] font-bold text-white backdrop-blur transition hover:bg-white/30 disabled:opacity-70 max-sm:min-h-[52px] max-sm:justify-center max-sm:rounded-[12px] max-sm:bg-white/[.14] max-sm:backdrop-blur-none"
    >
      {icon} Mi lista
    </button>
  );
}
