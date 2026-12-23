"use client";

import { useEffect } from "react";
import { coverSet } from "@/lib/courses/cover-src";

/**
 * Descarga en segundo plano unas imágenes (las portadas de los cursos) cuando la página ya ha cargado,
 * de pocas en pocas, para que al bajar ya estén y no salgan en blanco un segundo.
 * No pinta nada. Con «ahorro de datos» o una conexión lenta no hace nada.
 */
export default function WarmImages({ urls, sizes = "130px", concurrency = 4 }: { urls: (string | null | undefined)[]; /** Ancho con el que se van a ver: se baja ese tamaño, no el grande */ sizes?: string; concurrency?: number }) {
  const key = urls.filter(Boolean).join("|");
  useEffect(() => {
    const list = [...new Set(key.split("|").filter(Boolean))];
    if (!list.length) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn?.saveData || /2g|3g/.test(conn?.effectiveType ?? "")) return;
    let stop = false;
    let i = 0;
    const next = () => {
      if (stop || i >= list.length) return;
      const img = new Image();
      img.decoding = "async";
      img.onload = img.onerror = next;
      const src = list[i++];
      const set = coverSet(src);
      if (set) {
        img.sizes = sizes;
        img.srcset = set;
      }
      img.src = src;
    };
    const start = () => {
      for (let k = 0; k < concurrency; k++) next();
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    let t: ReturnType<typeof setTimeout> | undefined;
    const go = () => (w.requestIdleCallback ? w.requestIdleCallback(start, { timeout: 1500 }) : (t = setTimeout(start, 300)));
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => {
      stop = true;
      if (t) clearTimeout(t);
      window.removeEventListener("load", go);
    };
  }, [key, sizes, concurrency]);
  return null;
}
