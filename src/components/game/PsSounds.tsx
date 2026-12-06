"use client";

import { useEffect } from "react";
import { sounds } from "@/lib/core/fx";

/** «Pop» de consola cada vez que pasas a otra cosa seleccionable del juego (lo que lleva ps-sel o ps-group). */
export default function PsSounds() {
  useEffect(() => {
    let last: Element | null = null;
    const on = (e: Event) => {
      if (e instanceof PointerEvent && e.pointerType === "touch") return;
      const el = (e.target as Element | null)?.closest?.(".ps-group, .ps-sel");
      if (!el || el === last) return;
      last = el;
      sounds.pop();
    };
    const out = (e: PointerEvent) => {
      if (last && !last.contains(e.relatedTarget as Node | null)) last = null;
    };
    document.addEventListener("pointerover", on);
    document.addEventListener("focusin", on);
    document.addEventListener("pointerout", out);
    return () => {
      document.removeEventListener("pointerover", on);
      document.removeEventListener("focusin", on);
      document.removeEventListener("pointerout", out);
    };
  }, []);
  return null;
}
