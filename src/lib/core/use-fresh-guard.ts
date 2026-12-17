"use client";

import { useEffect, useRef, type SyntheticEvent } from "react";

/**
 * Una ventana que acaba de salir no hace caso a los toques durante un momento (400 ms).
 * Los avisos y celebraciones llegan un poco después que la página: si salen justo cuando el dedo ya iba a tocar
 * otra cosa (o con un doble toque), ese toque caía en su botón y llevaba a otra página o la cerraba sin verla
 * (simulación de 10 móviles, 17-12-2026). `key` cambia con cada pantalla nueva de la misma ventana.
 */
export function useFreshGuard(key: unknown = 0, ms = 400) {
  const born = useRef(0);
  useEffect(() => {
    born.current = performance.now();
  }, [key]);
  const fresh = () => born.current > 0 && performance.now() - born.current < ms;
  const block = (e: SyntheticEvent) => {
    if (!fresh()) return;
    e.preventDefault();
    e.stopPropagation();
  };
  return { fresh, block };
}
