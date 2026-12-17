"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * La portada del juego ocupa justo lo que queda de pantalla y la página no se mueve:
 * nada de bajar y subir, como una app. Mide dónde empieza y llega hasta abajo
 * (encima de la barra de pestañas del móvil, si está).
 * En el móvil la página SÍ se mueve: es la portada de bloques; el mapa va en su propia pantalla (VmHome).
 */
export default function GameStage({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = box.current!;
    const phone = window.matchMedia("(max-width: 767px)");
    const html = document.documentElement;
    const prev = { overflow: html.style.overflow, overscroll: html.style.overscrollBehavior };
    window.scrollTo(0, 0);
    const fit = () => {
      const small = phone.matches;
      html.style.overflow = small ? prev.overflow : "hidden";
      html.style.overscrollBehavior = small ? prev.overscroll : "none";
      const tabs = document.querySelector<HTMLElement>("[data-bottom-tabs]");
      // La barra es «fixed»: offsetParent siempre es null y antes contaba 0 (el mapa se metía debajo y tapaba el «−»).
      // Se mide cuánto ocupa de verdad desde abajo, con su margen flotante.
      const tr = tabs && getComputedStyle(tabs).display !== "none" ? tabs.getBoundingClientRect() : null;
      const below = tr && tr.height ? Math.max(0, window.innerHeight - tr.top) : 0;
      const map = el.querySelector<HTMLElement>("#mapa");
      // Móvil: la portada son bloques (la página baja si hace falta) y el mapa abre su propia pantalla
      if (small) {
        el.style.height = "auto";
        return;
      }
      // Ordenador con la barra de la izquierda (data-pc): arriba los 4 bloques y, debajo, el mapa grande (la página baja)
      if (document.querySelector("[data-pc]") && window.matchMedia("(min-width: 768px)").matches) {
        html.style.overflow = prev.overflow;
        html.style.overscrollBehavior = prev.overscroll;
        el.style.height = "auto";
        if (map) {
          map.style.flex = "none";
          map.style.height = `${Math.max(560, window.innerHeight - 120)}px`;
        }
        return;
      }
      if (map) map.style.flex = map.style.height = "";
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
    <div ref={box} className="pc-stage relative left-1/2 flex h-[calc(100dvh-210px)] w-[min(calc(100vw-24px),1700px)] max-sm:h-auto -translate-x-1/2 flex-col gap-3">
      {children}
    </div>
  );
}
