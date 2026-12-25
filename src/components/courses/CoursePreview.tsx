"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { CourseCard as Course } from "@/lib/courses/queries";
import { lockLabel } from "@/lib/courses/course-lock";
import { courseOutline } from "@/lib/courses/preview-actions";
import { LockIcon } from "@/components/ui/icons";
import Cover from "@/components/ui/Cover";
import { useMirando } from "@/lib/core/mirar";
import { useBackClose } from "@/lib/core/use-back-close";

type Item = Course & { locked: boolean };

/**
 * Ventana grande de un curso: portada, de qué va y sus bloques.
 * Al pulsar un curso no se entra directamente: primero se ve esto y, si apetece, «Entrar».
 * En el móvil ocupa la pantalla entera, como una página, con «‹» para volver.
 */
export default function CoursePreview({ c, onClose }: { c: Item; onClose: () => void }) {
  const [outline, setOutline] = useState<{ id: string; blocks: { title: string; lessons: number; titles: string[] }[] } | null>(null);
  const blocks = outline?.id === c.id ? outline.blocks : null;

  // En la muestra (/mirar) no hay sesión: los bloques salen de su propia dirección, solo con los títulos
  const muestra = useMirando();
  useEffect(() => {
    let alive = true;
    (muestra ? fetch(`/mirar/bloques/${c.id}`).then((r) => r.json()) : courseOutline(c.id))
      .then((b) => alive && setOutline({ id: c.id, blocks: b }))
      .catch(() => alive && setOutline({ id: c.id, blocks: [] }));
    return () => {
      alive = false;
    };
  }, [c.id, muestra]);

  // «Volver» del móvil cierra esta ventana (no salta a la página anterior)
  const salir = useBackClose(true, onClose);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  // Con un solo bloque, la lista son sus lecciones (el bloque suele llamarse como el curso)
  const MAX = 8;
  const rows = !blocks
    ? null
    : blocks.length === 1
      ? blocks[0].titles.slice(0, MAX).map((t) => ({ title: t, note: "" }))
      : blocks.map((b) => ({ title: b.title, note: `${b.lessons} ${b.lessons === 1 ? "lección" : "lecciones"}` }));
  const more = blocks?.length === 1 ? Math.max(0, blocks[0].titles.length - MAX) : 0;

  const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
  const finished = c.total > 0 && c.done >= c.total;
  const cta = finished ? "Repasar" : c.done > 0 ? "Continuar" : "Entrar";

  const list =
    rows === null ? (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-2xl bg-black/[.05]" />
        ))}
      </div>
    ) : rows.length > 0 ? (
      <>
        <p className="text-[17px] font-semibold text-[#14161f]">Qué vas a ver</p>
        <ol className="mt-3 overflow-hidden rounded-[20px] bg-white">
          {rows.map((b, i) => (
            <li key={i} className={`flex items-center gap-4 px-4 py-3 ${i > 0 ? "border-t border-black/[.06]" : ""}`}>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#fff1e8] text-[14px] font-bold tabular-nums text-[#c2410c]">{i + 1}</span>
              <span className="min-w-0 flex-1 text-[16px] font-medium leading-snug">{b.title}</span>
              {b.note && <span className="shrink-0 text-[14px] text-[#6b7080]">{b.note}</span>}
            </li>
          ))}
        </ol>
        {more > 0 && <p className="mt-3 px-1 text-[15px] text-[#6b7080]">Y {more} {more === 1 ? "lección" : "lecciones"} más.</p>}
      </>
    ) : null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={c.title}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 backdrop-blur-md max-sm:overscroll-contain max-sm:bg-[#f2f2f6] max-sm:backdrop-blur-none sm:items-center sm:p-6"
      onMouseDown={onClose}
    >
      {/* Ordenador (Pau, 17-12-2026: «tengo que bajar hasta abajo»): todo cabe en la pantalla. A la izquierda la portada,
          de qué va y el botón; a la derecha lo que vas a ver, que baja solo si es largo. Móvil: pantalla entera, como una página. */}
      <div
        className="cr-rise relative w-full overflow-hidden bg-white max-sm:min-h-full max-sm:bg-[#f2f2f6] max-sm:pb-[env(safe-area-inset-bottom)] sm:max-w-[680px] sm:rounded-[28px] sm:shadow-[0_30px_100px_rgba(0,0,0,.3)] md:grid md:h-[min(86vh,720px)] md:max-w-[1080px] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex min-h-0 flex-col max-md:sm:max-h-[86vh] max-md:sm:overflow-y-auto md:overflow-y-auto">
          {/* Portada */}
          <div className="relative p-4 pb-0 max-sm:p-0">
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[20px] bg-black/[.05] max-sm:rounded-none">
              <Cover src={c.cover} title={c.title} size="lg" className="h-full w-full" />
            </div>
            <button
              onClick={onClose}
              aria-label="Cerrar"
              className="absolute right-7 top-7 grid h-11 w-11 place-items-center rounded-full bg-white text-[24px] leading-none text-[#14161f] shadow-md transition hover:scale-105 max-sm:hidden md:hidden"
            >
              ×
            </button>
            <button
              onClick={onClose}
              aria-label="Volver"
              className="absolute left-3 top-[calc(env(safe-area-inset-top)+10px)] grid h-12 w-12 place-items-center rounded-full bg-white text-[32px] font-light leading-none text-[#14161f] shadow-md sm:hidden"
            >
              <span className="-mt-1">‹</span>
            </button>
          </div>

          <div className="flex flex-1 flex-col px-6 pb-6 pt-5 max-sm:mx-4 max-sm:-mt-6 max-sm:rounded-[24px] max-sm:bg-white max-sm:px-5 max-sm:relative">
            {c.shelf && <p className="text-[15px] font-medium text-[#6b7080]">{c.shelf}</p>}
            <h2 className="mt-0.5 text-[28px] font-bold leading-[1.1] tracking-[-0.02em] text-[#14161f] sm:text-[32px]">{c.title}</h2>
            <p className="mt-1.5 text-[15px] text-[#6b7080]">
              {c.total ? `${c.total} ${c.total === 1 ? "lección" : "lecciones"}` : "Próximamente"}
              {blocks && blocks.length > 1 ? ` · ${blocks.length} bloques` : ""}
              {finished ? "" : pct > 0 ? ` · ${pct} % hecho` : ""}
              {finished && <span className="font-semibold text-[#1a7f55]"> · ✓ Terminado</span>}
            </p>
            {c.description && <p className="mt-3 text-[17px] leading-relaxed text-[#424245] md:line-clamp-4">{c.description}</p>}

            {pct > 0 && !finished && (
              <div className="mt-4 h-[6px] overflow-hidden rounded-full bg-black/[.07]">
                <div className="h-full rounded-full bg-[#1a9e68]" style={{ width: `${pct}%` }} />
              </div>
            )}

            <div className="mt-auto pt-5">
              {c.locked ? (
                <span className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-black/[.05] px-5 text-[17px] font-semibold text-[#424245]">
                  <LockIcon className="h-4 w-4" /> {lockLabel(c)}
                </span>
              ) : (
                <Link
                  href={`/classroom/${c.id}`}
                  replace
                  onClick={salir}
                  className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-[#ff6a1a] px-8 text-[18px] font-bold text-white transition hover:bg-[#f25c0c]"
                >
                  <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>
                  {cta}
                </Link>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button onClick={onClose} className="min-h-11 rounded-full px-4 text-[16px] font-medium text-[#6b7080] transition hover:bg-black/[.05] hover:text-[#14161f] max-sm:hidden">
                  Ahora no
                </button>
                {c.card_name && c.card_active ? (
                  <span className="ml-auto flex items-center gap-3 rounded-full bg-[#f2f2f6] py-1.5 pl-1.5 pr-4 text-[15px] max-sm:ml-0">
                    {c.card_image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img loading="lazy" decoding="async"
                        src={c.card_image}
                        alt=""
                        className="h-10 w-10 rounded-full object-cover"
                        style={{ objectPosition: `50% ${c.card_focus ?? 30}%`, filter: finished ? undefined : "blur(3px) grayscale(.4)" }}
                      />
                    )}
                    <span>
                      <span className="block text-[13px] text-[#6b7080]">{finished ? "Tu cromo" : "Al terminarlo ganas"}</span>
                      <b className="text-[#14161f]">{finished ? c.card_name : "Un cromo nuevo"}</b>
                    </span>
                  </span>
                ) : null}
              </div>
            </div>

            {/* Sin las dos columnas, la lista va debajo */}
            {list && <div className="mt-7 md:hidden max-sm:-mx-1">{list}</div>}
          </div>
        </div>

        {/* Ordenador: la columna de la derecha */}
        <div className="relative hidden min-h-0 flex-col bg-[#f2f2f6] md:flex">
          <div className="flex justify-end p-4 pb-0">
            <button
              onClick={onClose}
              aria-label="Cerrar"
              className="grid h-11 w-11 place-items-center rounded-full bg-white text-[24px] leading-none text-[#14161f] transition hover:scale-105"
            >
              ×
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-1">{list}</div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
