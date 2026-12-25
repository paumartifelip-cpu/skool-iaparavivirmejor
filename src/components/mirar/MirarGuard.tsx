"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LockIcon } from "@/components/ui/icons";
import { CERRADO } from "@/lib/core/mirar";

/** Los sitios de la escuela que tienen su copia en la muestra. */
const ABIERTO = new Set(["/inicio", "/classroom", "/juego", "/juego/personajes", "/juego/tienda", "/juego/objetivos", "/community", "/album", "/calendar", "/members", "/yo"]);

/**
 * El guardián de la muestra. Los enlaces de la escuela llevan a su copia en /mirar; lo demás (entrar en un curso, publicar, comprar,
 * atacar…) enseña «Esto se abre cuando eres alumno». Y ninguna acción sale hacia el servidor, tampoco si quien mira tiene sesión.
 */
export default function MirarGuard() {
  const router = useRouter();
  const [shut, setShut] = useState(false);
  const box = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Suelta, sin su ventana, parecería la escuela de verdad
    if (window.top === window.self) location.replace("/por-dentro");
  }, []);

  useEffect(() => {
    const lock = () => setShut(true);
    const stop = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const click = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t?.closest || t.closest("[data-mirar]")) return;
      const a = t.closest<HTMLAnchorElement>("a[href]");
      if (a) {
        stop(e);
        const u = new URL(a.href, location.href);
        if (!t.closest("[data-cerrado]") && u.origin === location.origin && ABIERTO.has(u.pathname)) router.push("/mirar" + u.pathname + u.search + u.hash);
        else lock();
      } else if (t.closest("[data-cerrado]") && t.closest("button, input, textarea")) {
        stop(e);
        lock();
      }
    };
    const submit = (e: Event) => (stop(e), lock());
    window.addEventListener("click", click, true);
    window.addEventListener("auxclick", click, true);
    window.addEventListener("submit", submit, true);
    window.addEventListener(CERRADO, lock);
    // Por si alguna acción no pasa por client-actions; y sin precargar páginas de dentro, que aquí no se abren
    const orig = window.fetch;
    const guarded: typeof fetch = async (input, init) => {
      const h = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      if (h.has("next-action")) {
        lock();
        throw new Error("Esto se abre cuando eres alumno.");
      }
      const u = new URL(input instanceof Request ? input.url : String(input), location.href);
      if (h.has("next-router-prefetch") && u.origin === location.origin && !u.pathname.startsWith("/mirar")) return new Response(null, { status: 204 });
      return orig(input, init);
    };
    window.fetch = guarded;
    return () => {
      window.removeEventListener("click", click, true);
      window.removeEventListener("auxclick", click, true);
      window.removeEventListener("submit", submit, true);
      window.removeEventListener(CERRADO, lock);
      if (window.fetch === guarded) window.fetch = orig;
    };
  }, [router]);

  useEffect(() => {
    if (!shut) return;
    box.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setShut(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [shut]);

  if (!shut) return null;
  return (
    <div data-mirar role="dialog" aria-modal="true" aria-labelledby="mirar-t" className="fixed inset-0 z-[300] flex items-end justify-center bg-black/55 sm:items-center sm:p-6" onClick={() => setShut(false)}>
      <div className="sheet-in w-full max-w-[440px] rounded-t-[28px] bg-white px-6 pb-7 pt-7 text-center text-[#14161f] sm:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
        <span aria-hidden className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#f7d150] text-[#2b1f00]">
          <LockIcon className="h-7 w-7" />
        </span>
        <h2 id="mirar-t" className="mt-4 text-[24px] font-extrabold leading-tight tracking-[-0.02em]">Esto se abre cuando eres alumno</h2>
        <p className="mt-2 text-[17px] leading-snug text-[#4a5163]">Aquí puedes mirar cómo es todo. Para hacerlo de verdad, únete a la escuela.</p>
        <a href="/apuntate" target="_top" className="mt-6 flex min-h-[54px] items-center justify-center rounded-full bg-[#14161f] px-6 text-[18px] font-bold text-white hover:bg-black">Quiero unirme</a>
        <button ref={box} type="button" onClick={() => setShut(false)} className="mt-2 min-h-[50px] w-full rounded-full text-[17px] font-semibold text-[#4a5163] hover:bg-black/[.04]">Seguir mirando</button>
      </div>
    </div>
  );
}
