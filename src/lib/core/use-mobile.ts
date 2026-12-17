"use client";

import { useSyncExternalStore } from "react";

const Q = "(max-width: 767px)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(Q);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** ¿Es un móvil? (mismo corte que `max-sm:`). En el servidor, no. Solo para lo que no se puede hacer con clases. */
export function useMobile() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(Q).matches, () => false);
}
