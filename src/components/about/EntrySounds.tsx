"use client";

import { useEffect } from "react";
import { sounds } from "@/lib/core/fx";

/**
 * Sonidos de consola en la entrada (portada, login, pago): un «tic» suave al pasar por algo que se puede
 * elegir y un «clac» al pulsarlo. El navegador no deja sonar nada hasta el primer toque o tecla, así que
 * el primer toque despierta el sonido (y ya suena ese mismo «clac»).
 */
export default function EntrySounds() {
  useEffect(() => {
    let last: Element | null = null;
    const pick = (t: EventTarget | null) => (t as Element | null)?.closest?.(".ps-group, .ps-sel, a[href], button, [role='radio'], input[type='checkbox']");
    const over = (e: Event) => {
      if (e instanceof PointerEvent && e.pointerType === "touch") return;
      const el = pick(e.target);
      if (!el || el === last) return;
      last = el;
      sounds.tick();
    };
    const out = (e: PointerEvent) => {
      if (last && !last.contains(e.relatedTarget as Node | null)) last = null;
    };
    const press = (e: Event) => {
      const el = pick(e.target);
      if (!el || (el as HTMLButtonElement).disabled) return;
      sounds.select();
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("focusin", over);
    document.addEventListener("pointerout", out);
    document.addEventListener("click", press, true);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("focusin", over);
      document.removeEventListener("pointerout", out);
      document.removeEventListener("click", press, true);
    };
  }, []);
  return null;
}
