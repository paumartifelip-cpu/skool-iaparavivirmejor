"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/** Páginas que se pueden cargar por adelantado: verlas no cambia nada. Las partidas y lo del administrador, no. */
const OK = /^\/(inicio|community|classroom|members|album|calendar|perfil|settings|logros|about|map|juego)(\/|\?|$)/;
const NO = /^\/juego\/(ataque|defender|ejemplo|admin)|\/gestionar|[?&](editar|edit)=/;

/**
 * Vale para todos los enlaces de la escuela: en cuanto el ratón se para encima (o el dedo lo toca), la página empieza
 * a cargarse. Entre eso y soltar el clic pasan 100–300 ms: casi siempre lo que tarda la página en llegar.
 */
export default function IntentPrefetch() {
  const router = useRouter();
  // Cada vez que se cambia de página se vuelve a mirar (lo ya cargado no se pide otra vez)
  const path = usePathname();
  useEffect(() => {
    let wait = 0;
    let last = "";
    const go = (href: string) => router.prefetch(href, { kind: "full" });
    const link = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.origin !== location.origin) return "";
      const href = a.pathname + a.search;
      return OK.test(href) && !NO.test(href) && href !== location.pathname + location.search ? href : "";
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const href = link(e);
      if (href === last) return;
      last = href;
      window.clearTimeout(wait);
      // Un momento de margen: pasar el ratón por encima de veinte tarjetas no pide veinte páginas
      if (href) wait = window.setTimeout(() => go(href), 50);
    };
    const down = (e: PointerEvent) => {
      const href = link(e);
      if (href) go(href);
    };
    // En el móvil no hay ratón que avise: con la página ya quieta, se cargan por adelantado las pestañas de abajo
    // y las del juego (son pocas y se tocan mucho). Así se abren al instante.
    const touch = matchMedia("(hover: none)").matches;
    let idle = 0;
    const ahead = () => {
      const seen = new Set<string>();
      document.querySelectorAll<HTMLAnchorElement>("[data-bottom-tabs] a[href], nav[aria-label='Juego'] a[href]").forEach((a) => {
        const href = a.pathname + a.search;
        if (!seen.has(href) && OK.test(href) && !NO.test(href) && href !== location.pathname) {
          seen.add(href);
          go(href);
        }
      });
    };
    // A los 0,6 s (antes 1,5 s): en la simulación de 10 móviles, quien toca rápido llegaba antes que la carga
    if (touch) idle = window.setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(ahead, { timeout: 1200 }) : ahead()), 600);
    document.addEventListener("pointerover", over, { passive: true });
    document.addEventListener("pointerdown", down, { passive: true });
    return () => {
      window.clearTimeout(wait);
      window.clearTimeout(idle);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerdown", down);
    };
  }, [router, path]);
  return null;
}
