"use client";

import { useEffect } from "react";

/**
 * Al entrar a un curso sin decir qué lección, se abre la primera que falta. Aquí se apunta en la dirección cuál es: si no,
 * al completarla la página se volvía a pintar, «la primera que falta» ya era la siguiente y saltaba sola: no se veía
 * la nota del test ni la apertura del cromo. No carga nada: solo cambia la dirección.
 */
export default function PinLesson({ href }: { href: string }) {
  useEffect(() => {
    window.history.replaceState(null, "", href + window.location.hash);
  }, [href]);
  return null;
}
