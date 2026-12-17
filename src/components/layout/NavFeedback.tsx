"use client";

import { useEffect, useState } from "react";

/**
 * Respuesta al instante al tocar un enlace: una rayita naranja arriba que avanza hasta que llega la página nueva.
 * Con red lenta (3G, 4G flojo) la página tarda 300–900 ms en llegar y, sin nada que se mueva, parece que el toque
 * no ha funcionado y se vuelve a tocar (simulación de 10 móviles, 17-12-2026). Así se nota a la primera.
 * Se quita sola en cuanto cambia la dirección, al ir atrás o, si no llega nada, a los 8 s.
 */
export default function NavFeedback() {
  const [on, setOn] = useState(0);
  useEffect(() => {
    let from = "";
    let raf = 0;
    let stop = 0;
    const here = () => location.pathname + location.search;
    const end = () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(stop);
      setOn(0);
    };
    const watch = () => {
      if (here() !== from) return end();
      raf = requestAnimationFrame(watch);
    };
    const click = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.origin !== location.origin) return;
      from = here();
      if (a.pathname + a.search === from) return;
      end();
      setOn(Date.now());
      raf = requestAnimationFrame(watch);
      stop = window.setTimeout(end, 8000);
    };
    // En la fase de captura: los enlaces de Next cancelan el clic normal para navegar ellos
    document.addEventListener("click", click, true);
    window.addEventListener("popstate", end);
    return () => {
      end();
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", end);
    };
  }, []);
  if (!on) return null;
  return (
    <div
      key={on}
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-[200] h-[3px] overflow-hidden"
    >
      <style>{`@keyframes nav-wait{0%{transform:scaleX(.08)}30%{transform:scaleX(.45)}100%{transform:scaleX(.9)}}`}</style>
      <div className="h-[3px] w-full origin-left bg-[#ff6a1a] [animation:nav-wait_4s_cubic-bezier(.1,.7,.2,1)_forwards]" />
    </div>
  );
}
