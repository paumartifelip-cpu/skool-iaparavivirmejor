"use client";

import { useSyncExternalStore } from "react";

const subscribe = (cb: () => void) => {
  const v = window.visualViewport;
  v?.addEventListener("resize", cb);
  v?.addEventListener("scroll", cb);
  return () => {
    v?.removeEventListener("resize", cb);
    v?.removeEventListener("scroll", cb);
  };
};

/**
 * Cuánto tapa por abajo el teclado del móvil (px; 0 si está recogido). El iPhone no encoge la página al abrirlo:
 * lo fijo de abajo se quedaría escondido detrás.
 */
export function useTeclado() {
  return useSyncExternalStore(
    subscribe,
    () => {
      const v = window.visualViewport;
      if (!v || v.scale > 1.05) return 0;
      const h = Math.round(window.innerHeight - v.height - v.offsetTop);
      return h > 120 ? h : 0;
    },
    () => 0,
  );
}
