"use client";

import { useCallback, useEffect, useRef } from "react";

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
    return () => {
      window.removeEventListener("popstate", onPop);
      if (!popped && !leaving.current && window.history.state?.capa === mark) window.history.back();
    };
  }, [open]);

  return useCallback(() => {
    leaving.current = true;
  }, []);
}
