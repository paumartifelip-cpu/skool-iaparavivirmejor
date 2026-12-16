"use client";

import { useState } from "react";
import { sharePost } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";

/** Compartir una publicación fuera: el menú del móvil o, si no hay, copiar el enlace. Cada vez, +1 Paúnto (con un máximo al día). */
export default function ShareButton({ path, title, postId }: { path: string; title: string; postId?: string }) {
  const [done, setDone] = useState<string | null>(null);
  const flash = (t: string) => {
    setDone(t);
    setTimeout(() => setDone(null), 2200);
  };
  async function share() {
    const url = location.origin + path;
    sounds.pop();
    try {
      let copied = false;
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
      const r = postId ? await sharePost(postId).catch(() => null) : null;
      if (r?.point) {
        sounds.coins();
        flash(copied ? "Enlace copiado · +1 Paúnto" : "+1 Paúnto");
      } else flash(copied ? "¡Enlace copiado!" : "¡Compartido!");
    } catch {
      /* lo ha cancelado: no suma */
    }
  }
  return (
    <button onClick={share} className="relative flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 max-sm:min-h-12 max-sm:min-w-12 max-sm:justify-center text-[14px] text-mute sm:px-2.5 sm:text-[15px] hover:bg-black/[.05] hover:text-ink" title="Envíala a alguien de fuera y ganas 1 Paúnto">
      <svg viewBox="0 0 24 24" className="h-5 w-5 max-sm:h-6 max-sm:w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z" />
      </svg>
      <span className="max-[430px]:sr-only">Compartir</span>
      {done && <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-[12px] font-semibold text-white">{done}</span>}
    </button>
  );
}
