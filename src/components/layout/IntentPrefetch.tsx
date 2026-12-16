"use client";

import { useRouter } from "next/navigation";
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
    document.addEventListener("pointerover", over, { passive: true });
    document.addEventListener("pointerdown", down, { passive: true });
    return () => {
      window.clearTimeout(wait);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerdown", down);
    };
  }, [router]);
  return null;
}
