"use client";

import { useEffect, useState, type ReactNode } from "react";

/*
 * Piezas solo para el móvil: lo secundario se esconde detrás de un botón grande.
 * En el ordenador no se nota que están: el contenido sale siempre, como si no existieran.
 */

const LOOK = {
  claro: { background: "#fff", color: "#111827", boxShadow: "inset 0 0 0 1px rgba(15,23,42,.12)" },
  oscuro: { background: "rgba(255,255,255,.09)", color: "#fff", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.14)" },
};

/** Un apartado que en el móvil se abre al tocarlo. Con «id», también se abre si el enlace apunta a él (#id). */
export function Plegable({ id, icon, title, note, dark = false, plain = false, thin = false, children }: { id?: string; icon?: string; title: ReactNode; note?: ReactNode; dark?: boolean; /** Fila de lista sin caja (solo una raya fina debajo), como en las apps del móvil */ plain?: boolean; /** Letra normal (no negrita) y sin icono, como las listas de la app de PlayStation */ thin?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!id) return;
    const look = () => {
      if (window.location.hash !== `#${id}`) return;
      setOpen(true);
      setTimeout(() => document.getElementById(id)?.scrollIntoView(), 60);
    };
    const t = setTimeout(look, 0);
    window.addEventListener("hashchange", look);
    return () => {
      clearTimeout(t);
      window.removeEventListener("hashchange", look);
    };
  }, [id]);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        style={plain ? { color: dark ? "#fff" : "#111827", boxShadow: `inset 0 -1px 0 ${dark ? "rgba(255,255,255,.12)" : "rgba(15,23,42,.1)"}` } : dark ? LOOK.oscuro : LOOK.claro}
        className={`flex w-full items-center gap-3 text-left sm:hidden ${thin ? "min-h-[56px]" : "min-h-[64px]"} ${plain ? "px-1 py-3" : "rounded-[20px] px-4 py-3"}`}
      >
        {icon && !thin && (
          <span className="shrink-0 text-[26px] leading-none" aria-hidden>
            {icon}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className={`block leading-snug ${thin ? "text-[17px] font-normal" : plain ? "text-[19px] font-semibold" : "text-[17px] font-semibold"}`}>{title}</span>
          {note && <span className="block text-[14px] leading-snug opacity-70">{note}</span>}
        </span>
        <svg viewBox="0 0 24 24" className={`${thin ? "h-5 w-5 opacity-45" : "h-6 w-6 opacity-60"} shrink-0 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div className={open ? "max-sm:pt-3" : "max-sm:hidden"}>{children}</div>
    </>
  );
}

/** El resto de una lista larga: en el móvil sale al tocar el botón. */
export function VerMas({ label, dark = false, children }: { label: string; dark?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className={open ? "contents" : "hidden sm:contents"}>{children}</div>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} style={dark ? LOOK.oscuro : LOOK.claro} className="col-span-full mt-1 min-h-14 w-full rounded-full px-5 text-[17px] font-semibold sm:hidden">
          {label}
        </button>
      )}
    </>
  );
}
