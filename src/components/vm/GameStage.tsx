"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * La portada del juego ocupa justo lo que queda de pantalla y la página no se mueve:
 * nada de bajar y subir, como una app. Mide dónde empieza y llega hasta abajo
 * (encima de la barra de pestañas del móvil, si está).
 */
export default function GameStage({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = box.current!;
    const html = document.documentElement;
    const prev = { overflow: html.style.overflow, overscroll: html.style.overscrollBehavior };
    window.scrollTo(0, 0);
    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    const fit = () => {
      const tabs = document.querySelector<HTMLElement>("[data-bottom-tabs]");
      const below = tabs && tabs.offsetParent !== null ? tabs.offsetHeight : 0;
      // Desde donde empieza en pantalla ahora mismo (si la página ha bajado, el escenario crece hasta abajo)
      const top = Math.max(0, el.getBoundingClientRect().top);
      el.style.height = `${Math.max(420, window.innerHeight - top - below - 12)}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    // Si se baja al mapa («Jugar →»), el escenario vuelve a llegar hasta abajo (sin franja vacía)
    window.addEventListener("scroll", fit, { passive: true });
    const ro = new ResizeObserver(fit);
    ro.observe(document.body);
    return () => {
      html.style.overflow = prev.overflow;
      html.style.overscrollBehavior = prev.overscroll;
      window.removeEventListener("resize", fit);
      window.removeEventListener("scroll", fit);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={box} className="relative left-1/2 flex h-[calc(100dvh-210px)] w-[min(calc(100vw-24px),1700px)] -translate-x-1/2 flex-col gap-3">
      {children}
    </div>
  );
}
