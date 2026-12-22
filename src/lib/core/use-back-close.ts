"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Se está yendo a otra página ahora mismo: la capa que se cierre en este momento no debe hacer «atrás», porque anularía el
 * viaje (te quedabas en la misma página y había que tocar otra vez). Se apunta solo al tocar un enlace; llámalo antes de un
 * router.push o router.replace que cierre una capa.
 */
let away = 0;
export const goingAway = () => void (away = Date.now());
const AWAY_MS = 1500;
function noteLink(e: Event) {
  const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (a && a.target !== "_blank" && a.origin === window.location.origin && a.pathname + a.search !== window.location.pathname + window.location.search) goingAway();
}

/**
 * Una capa que se abre encima de la página (Avisos, una ventana, el avance de un curso…) se cierra con el
 * «volver» del móvil (deslizar desde el borde en el iPhone, la flecha de Android) en vez de saltar a la página
 * anterior y dejar la capa abierta (Pau, 17-12-2026).
 *
 * Al abrirse añade una entrada al historial con la MISMA dirección; «volver» la quita y cierra la capa.
 * Si se cierra con su «‹» o su ×, quitamos nosotros esa entrada para que no quede un paso de más.
 *
 * Devuelve `salir()`: llámalo en un enlace de dentro de la capa que lleva a otra página (y pon `replace` en el
 * enlace), así la página nueva ocupa el sitio de la entrada de la capa y no se deshace la navegación.
 */
export function useBackClose(open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  const leaving = useRef(false);

  useEffect(() => {
    if (!open) return;
    leaving.current = false;
    const mark = Math.random().toString(36).slice(2);
    window.history.pushState({ capa: mark }, "");
    let popped = false;
    const onPop = () => {
      popped = true;
      close.current();
    };
    window.addEventListener("popstate", onPop);
    document.addEventListener("pointerdown", noteLink, true);
    document.addEventListener("click", noteLink, true);
    return () => {
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("pointerdown", noteLink, true);
      document.removeEventListener("click", noteLink, true);
      if (!popped && !leaving.current && Date.now() - away > AWAY_MS && window.history.state?.capa === mark) window.history.back();
    };
  }, [open]);

  return useCallback(() => {
    leaving.current = true;
  }, []);
}
