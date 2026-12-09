"use client";

import { useEffect, useRef } from "react";
import { useEgg } from "@/components/layout/EasterEggs";
import { rain, sounds } from "@/lib/core/fx";

/** Huevo de pascua que se descubre al ver un sitio de la página (por ejemplo, el final de «Cómo se juega»). */
export default function EggOnView({ code, fx = ["✨"] }: { code: string; fx?: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const egg = useEgg();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      sounds.secret();
      rain(fx, 30, 2500);
      void egg(code);
    });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  return <div ref={ref} aria-hidden className="h-px" />;
}
