"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Pinta primero la pantalla y, un fotograma después, lo pesado (el globo del mapa).
 * Al tocar «Mapa» en un móvil lento, preparar el globo tardaba 300–400 ms y en ese rato no cambiaba nada:
 * parecía que el toque no había funcionado (simulación de 10 móviles, 17-12-2026).
 */
export default function AfterPaint({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => setOn(true));
    });
    return () => cancelAnimationFrame(raf);
  }, []);
  return on ? children : null;
}
