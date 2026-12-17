"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { CourseCard as Course } from "@/lib/courses/queries";
import { lockLabel } from "@/lib/courses/course-lock";
import { courseOutline } from "@/lib/courses/preview-actions";
import { LockIcon } from "@/components/ui/icons";
import Cover from "@/components/ui/Cover";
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

  useEffect(() => {
    let alive = true;
    courseOutline(c.id)
      .then((b) => alive && setOutline({ id: c.id, blocks: b }))
      .catch(() => alive && setOutline({ id: c.id, blocks: [] }));
    return () => {
      alive = false;
    };
  }, [c.id]);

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

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={c.title}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 pt-[5vh] backdrop-blur-md max-sm:overscroll-contain max-sm:bg-white max-sm:p-0 max-sm:backdrop-blur-none sm:p-6 sm:pt-[6vh]"
      onMouseDown={onClose}
    >
      <div
        className="cr-rise relative w-full max-w-[860px] overflow-hidden rounded-[28px] bg-white shadow-[0_30px_100px_rgba(0,0,0,.3)] max-sm:min-h-full max-sm:rounded-none max-sm:pb-[env(safe-area-inset-bottom)] max-sm:shadow-none"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Portada */}
        <div className="relative aspect-[16/9] w-full bg-black/[.05]">
          <Cover src={c.cover} title={c.title} size="lg" className="h-full w-full" />
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-white to-transparent" />
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-[22px] leading-none text-ink shadow-md transition hover:scale-105 max-sm:hidden"
          >
            ×
          </button>
          {/* Móvil: es una pantalla entera, no una ventanita; se vuelve con «‹» */}
          <button
            onClick={onClose}
            aria-label="Volver"
            className="absolute left-3 top-[calc(env(safe-area-inset-top)+10px)] grid h-12 w-12 place-items-center rounded-full bg-white/95 text-[32px] font-light leading-none text-ink shadow-md sm:hidden"
          >
            <span className="-mt-1">‹</span>
          </button>
        </div>

        <div className="-mt-6 px-6 pb-8 max-sm:px-5 sm:px-10">
          {c.shelf && <p className="relative text-[13px] font-semibold uppercase tracking-[.16em] text-mute">{c.shelf}</p>}
          <h2 className="relative mt-1 text-[30px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[40px]">{c.title}</h2>
          <p className="mt-2 text-[14px] text-mute">
            {c.total ? `${c.total} ${c.total === 1 ? "lección" : "lecciones"}` : "Próximamente"}
            {blocks && blocks.length > 1 ? ` · ${blocks.length} bloques` : ""}
            {finished ? " · ✓ Terminado" : pct > 0 ? ` · ${pct} % hecho` : ""}
          </p>
          {c.description && <p className="mt-4 max-w-[640px] text-[17px] leading-relaxed text-ink/80">{c.description}</p>}

          {pct > 0 && !finished && (
            <div className="mt-5 h-[3px] max-w-[440px] overflow-hidden rounded-full bg-black/10">
              <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {c.locked ? (
              <span className="flex items-center gap-2 rounded-full bg-black/[.05] px-5 py-3 text-[15px]">
                <LockIcon className="h-4 w-4" /> {lockLabel(c)}
              </span>
            ) : (
              <Link href={`/classroom/${c.id}`} replace onClick={salir} className="rounded-full bg-ink px-9 py-3.5 text-[17px] font-semibold text-white transition hover:scale-[1.03]">
                ▶ {cta}
              </Link>
            )}
            <button onClick={onClose} className="rounded-full px-5 py-3 text-[15px] font-medium text-mute transition hover:bg-black/[.05] hover:text-ink">
              Ahora no
            </button>
            {c.card_name && c.card_active ? (
              <span className="ml-auto flex items-center gap-3 rounded-full bg-black/[.03] py-1.5 pl-1.5 pr-4 text-[14px] ring-1 ring-black/10">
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
                  <span className="block text-[12px] text-mute">{finished ? "Tu cromo" : "Al terminarlo ganas"}</span>
                  <b>{finished ? c.card_name : "Un cromo nuevo"}</b>
                </span>
              </span>
            ) : null}
          </div>

          {/* Qué vas a ver */}
          {rows === null ? (
            <div className="mt-9 space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-2xl bg-black/[.04]" />
              ))}
            </div>
          ) : rows.length > 0 ? (
            <div className="mt-9">
              <p className="text-[13px] font-semibold uppercase tracking-[.16em] text-mute">Qué vas a ver</p>
              <ol className="mt-3 divide-y divide-black/[.06] rounded-2xl ring-1 ring-black/[.08]">
                {rows.map((b, i) => (
                  <li key={i} className="flex items-center gap-4 px-5 py-3.5">
                    <span className="w-7 shrink-0 text-[14px] font-semibold tabular-nums text-mute">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1 truncate text-[16px] font-medium">{b.title}</span>
                    {b.note && <span className="shrink-0 text-[13px] text-mute">{b.note}</span>}
                  </li>
                ))}
              </ol>
              {more > 0 && <p className="mt-3 px-1 text-[14px] text-mute">Y {more} {more === 1 ? "lección" : "lecciones"} más.</p>}
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
