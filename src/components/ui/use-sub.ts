"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useRef } from "react";

/**
 * Móvil: una «pantalla de dentro» sin cambiar de página (?ver=…): tocar una fila abre otra pantalla y el botón
 * «atrás» (el del móvil o el nuestro) vuelve. Va en la dirección, así que se puede compartir y recargar.
 * No pide nada al servidor: Next sincroniza history.pushState con useSearchParams.
 */
export function useSub(key = "ver") {
  const sp = useSearchParams();
  const value = sp.get(key);
  const pushed = useRef(false);
  const open = useCallback(
    (v: string) => {
      const u = new URL(window.location.href);
      u.searchParams.set(key, v);
      u.hash = "";
      window.history.pushState(null, "", u);
      pushed.current = true;
      window.scrollTo(0, 0);
    },
    [key],
  );
  const close = useCallback(() => {
    // Si la abrimos nosotros, «atrás» de verdad (así el botón del móvil no repite pantalla)
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
      return;
    }
    const u = new URL(window.location.href);
    u.searchParams.delete(key);
    window.history.replaceState(null, "", u);
    window.scrollTo(0, 0);
  }, [key]);
  return [value, open, close] as const;
}
