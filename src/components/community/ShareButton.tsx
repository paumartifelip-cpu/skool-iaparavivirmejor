"use client";

import { useState } from "react";
import { sounds } from "@/lib/core/fx";

/** Compartir una publicación: el menú del móvil o, si no hay, copiar el enlace. */
export default function ShareButton({ path, title }: { path: string; title: string }) {
  const [done, setDone] = useState(false);
  async function share() {
    const url = location.origin + path;
    sounds.pop();
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }
    } catch {
      /* lo ha cancelado */
    }
  }
  return (
    <button onClick={share} className="relative flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[15px] text-mute hover:bg-black/[.05] hover:text-ink" aria-label="Compartir">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z" />
      </svg>
      {done && <span className="absolute left-full ml-1 whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-[12px] font-semibold text-white">¡Enlace copiado!</span>}
    </button>
  );
}
