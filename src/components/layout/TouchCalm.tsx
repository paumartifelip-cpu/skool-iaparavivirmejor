"use client";

import { useEffect } from "react";

/**
 * Mantener el dedo sobre un botón, una tarjeta o un dibujo (en vez de tocar) abría en Android el menú del navegador
 * («Abrir en pestaña nueva», «Descargar imagen»…), que asusta y no sirve de nada aquí (simulación «mayores», 17-12-2026).
 * En el iPhone lo mismo lo evita globals.css (-webkit-touch-callout). El texto de lecciones y publicaciones
 * (.prose-lesson) y los campos de escribir siguen con su menú de siempre para poder copiar y pegar.
 */
export default function TouchCalm() {
  useEffect(() => {
    const on = (e: MouseEvent) => {
      if ((e as PointerEvent).pointerType !== "touch") return;
      const t = e.target as Element | null;
      if (!t?.closest || t.closest(".prose-lesson, input, textarea, [contenteditable=true]")) return;
      if (t.closest("a[href], button, summary, label, [role=button], img, svg")) e.preventDefault();
    };
    document.addEventListener("contextmenu", on);
    return () => document.removeEventListener("contextmenu", on);
  }, []);
  return null;
}
