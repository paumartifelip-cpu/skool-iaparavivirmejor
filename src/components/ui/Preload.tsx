"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Carga por adelantado páginas que casi seguro se abrirán (la clase siguiente, las pestañas principales),
 * cuando el navegador está libre: al tocarlas ya están listas, también en el móvil (donde no hay «pasar el ratón»).
 * No hace nada con el «ahorro de datos» activado.
 */
export default function Preload({ hrefs, delay = 1500 }: { hrefs: string[]; delay?: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const key = hrefs.join("|");
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const here = location.pathname + location.search;
    const todo = key.split("|").filter((h) => h && h !== here && h !== location.pathname);
    if (!todo.length) return;
    let idle = 0;
    const t = window.setTimeout(() => {
      const run = () => todo.forEach((h) => router.prefetch(h, { kind: "full" }));
      idle = "requestIdleCallback" in window ? window.requestIdleCallback(run, { timeout: 2000 }) : (run(), 0);
    }, delay);
    return () => {
      window.clearTimeout(t);
      if (idle && "cancelIdleCallback" in window) window.cancelIdleCallback(idle);
    };
    // Solo cuando cambia la lista o la página actual
  }, [key, pathname, delay, router]);
  return null;
}
