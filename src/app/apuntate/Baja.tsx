"use client";

import { useEffect, useRef, useState } from "react";
import { money } from "@/components/billing/PlanPicker";

const MS = 1800;

/** Un precio que, al aplicar un cupón, se ve bajar hasta el nuevo (Pau, 30-12-2026). from: desde dónde empieza a bajar nada más salir. Con «reducir movimiento», cambia de golpe. */
export default function Baja({ to, from = to, currency }: { to: number; from?: number; currency: string }) {
  const [shown, setShown] = useState(from);
  const now = useRef(from);
  useEffect(() => {
    const start = now.current;
    if (start === to) return;
    const still = start < to || matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let t0 = 0;
    const step = (t: number) => {
      t0 ||= t;
      const k = still ? 1 : Math.min(1, (t - t0) / MS);
      // Frena al llegar. Por el camino, sin céntimos: se lee mejor
      now.current = k === 1 ? to : Math.max(to, Math.ceil((start + (to - start) * (1 - (1 - k) ** 3)) / 100) * 100);
      setShown(now.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return (
    <>
      <span aria-hidden className="tabular-nums">{money(shown, currency)}</span>
      <span className="sr-only">{money(to, currency)}</span>
    </>
  );
}
