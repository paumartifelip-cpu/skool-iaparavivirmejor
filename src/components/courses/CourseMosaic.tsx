"use client";

import { lockLabel } from "@/lib/courses/course-lock";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { sounds } from "@/lib/core/fx";
import type { CourseCard } from "@/lib/courses/queries";
import CourseBadge from "@/components/courses/CourseBadge";
import { LockIcon } from "@/components/ui/icons";

type Course = CourseCard & { locked: boolean };

/** Quita acentos y mayúsculas para buscar «cine» y encontrar «Cíne». */
const norm = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Vista «Mosaico»: todas las portadas a la vista (en claro); la que tiene el cursor se agranda y sale abajo, en la barra de consola. */
export default function CourseMosaic({
  courses,
  toolbar,
  top,
}: {
  courses: Course[];
  toolbar?: React.ReactNode;
  /** Encima de las portadas: «Tu siguiente paso». */
  top?: React.ReactNode;
}) {
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);

  // «/» o Cmd+K llevan al buscador; Escape lo vacía.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest(
        "input, textarea, [contenteditable]",
      );
      if (
        (e.key === "/" && !typing) ||
        (e.key === "k" && (e.metaKey || e.ctrlKey))
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const shown = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return courses;
    return courses.filter((c) => {
      const text = norm(
        [c.title, c.formal_title, c.description, c.shelf].join(" "),
      );
      return words.every((w) => text.includes(w));
    });
  }, [q, courses]);

  // Al entrar: el curso que tienes a medias (o el primero que puedes empezar)
  const first = useMemo(
    () => courses.find((c) => !c.locked && c.done > 0 && c.done < c.total) ?? courses.find((c) => !c.locked) ?? courses[0],
    [courses],
  );
  const [focusId, setFocusId] = useState<string | null>(null);
  const focus = courses.find((c) => c.id === focusId) ?? first;

  // La portada crece hacia dentro de la pantalla: las de los bordes no se cortan.
  function enter(e: React.MouseEvent<HTMLElement>, c: Course) {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = r.left < 40 ? "left" : r.right > window.innerWidth - 40 ? "right" : "center";
    el.style.transformOrigin = `${x} center`;
    if (c.id !== focus?.id) {
      setFocusId(c.id);
      sounds.pop();
    }
  }

  const fpct = focus?.total ? Math.round((focus.done / focus.total) * 100) : 0;
  const cta = !focus || focus.locked ? null : fpct >= 100 ? "Repasar" : fpct > 0 ? "Continuar" : "Empezar";

  return (
    <>
      <div className="game-light relative left-1/2 -my-8 min-h-[calc(100vh-64px)] w-screen -translate-x-1/2 pb-44 md:-my-10">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-3 px-5 pb-6 pt-8 md:px-8">
          <div>
            <h1 className="text-[32px] font-semibold tracking-[-0.03em] sm:text-[40px]">Cursos</h1>
            <p className="mt-1 text-[15px] text-mute">
              {q ? `${shown.length} de ${courses.length} cursos` : `${courses.length} cursos`} · pulsa <kbd className="rounded-md bg-black/[.06] px-1.5 py-0.5 text-[13px] font-semibold text-ink-2">/</kbd> para buscar
            </p>
          </div>
          {toolbar}
        </div>

        {top && !q && <div className="mx-auto max-w-[1600px] px-5 pb-3 md:px-8">{top}</div>}

        {shown.length ? (
          <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-3 px-5 sm:grid-cols-2 md:px-8 lg:grid-cols-3 xl:grid-cols-4 [&:has(>a:hover)>a:not(:hover)]:opacity-75">
            {shown.map((c) => {
              const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
              const tile = (
                <>
                  {c.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.cover} alt="" draggable={false} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="grid h-full w-full place-items-center bg-[linear-gradient(150deg,#0a84ff,#5e2bff)] p-6 text-center text-xl font-bold text-white">{c.title}</div>
                  )}
                  {c.published && !c.locked && <CourseBadge badge={c.badge} className="left-3 top-3" />}
                  {c.locked && (
                    <div className="absolute inset-0 grid place-items-center bg-black/55 text-sm font-medium text-white">
                      <div className="flex flex-col items-center gap-1">
                        <LockIcon className="h-7 w-7" />
                        {lockLabel(c)}
                      </div>
                    </div>
                  )}
                  {!c.published && <span className="absolute left-2.5 top-2.5 rounded-full bg-black/70 px-2.5 py-0.5 text-[12px] font-semibold text-white">Borrador</span>}
                  {pct >= 100 && <span className="absolute right-2.5 top-2.5 rounded-full bg-[#34c759] px-2.5 py-0.5 text-[12px] font-bold text-white">✓</span>}
                  {pct > 0 && pct < 100 && (
                    <div className="absolute inset-x-0 bottom-0 h-[5px] bg-black/30" title={`${pct} % visto`}>
                      <div className="h-full bg-[#0a84ff]" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </>
              );
              const cls =
                "game-tile relative block aspect-video overflow-hidden rounded-[16px] bg-black/[.04] shadow-[0_8px_24px_-14px_rgba(0,0,0,.35)] transition-opacity hover:z-10 focus-visible:z-10";
              return c.locked ? (
                <a key={c.id} aria-disabled title={c.title} onMouseEnter={(e) => enter(e, c)} data-on={c.id === focus?.id} className={`${cls} cursor-not-allowed`}>
                  {tile}
                </a>
              ) : (
                <Link
                  key={c.id}
                  href={`/classroom/${c.id}`}
                  title={c.title}
                  draggable={false}
                  onMouseEnter={(e) => enter(e, c)}
                  onFocus={() => setFocusId(c.id)}
                  data-on={c.id === focus?.id}
                  className={cls}
                >
                  {tile}
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="px-6 py-24 text-center text-lg text-mute">
            No hay ningún curso con «{q}».{" "}
            <button onClick={() => setQ("")} className="font-medium text-ink underline">
              Ver todos
            </button>
          </p>
        )}
      </div>

      {/* Barra de abajo, como la de una consola: el curso señalado y el buscador.
          Fuera del bloque de ancho completo: su «transform» impediría que se quede fija abajo. */}
      <div className="fixed bottom-[calc(76px+env(safe-area-inset-bottom))] left-1/2 z-30 md:bottom-5 flex w-[min(980px,calc(100vw-24px))] -translate-x-1/2 items-center gap-3 rounded-[24px] bg-white/85 p-2.5 shadow-[0_20px_60px_-10px_rgba(0,40,120,.35)] ring-1 ring-black/10 backdrop-blur-xl">
        {focus && (
          <div key={focus.id} className="cr-rise hidden min-w-0 flex-1 items-center gap-3 sm:flex">
            {focus.cover && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={focus.cover} alt="" className="aspect-video w-[104px] shrink-0 rounded-[12px] object-cover ring-1 ring-black/5" />
            )}
            <div className="min-w-0 flex-1">
              <b className="block truncate text-[16px] leading-tight">{focus.title}</b>
              <div className="mt-1.5 flex items-center gap-2 text-[12px] text-mute">
                <span className="h-1.5 w-24 overflow-hidden rounded-full bg-black/10">
                  <span className="block h-full rounded-full bg-[#0a84ff]" style={{ width: `${fpct}%` }} />
                </span>
                {focus.locked ? (lockLabel(focus, true)) : `${focus.done}/${focus.total} lecciones`}
              </div>
            </div>
            {cta && (
              <Link href={`/classroom/${focus.id}`} className="shrink-0 rounded-full bg-ink px-5 py-2.5 text-[15px] font-semibold text-white transition hover:scale-[1.03]">
                ▶ {cta}
              </Link>
            )}
          </div>
        )}
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            input.current?.blur();
          }}
          className="flex w-full items-center gap-1 rounded-[16px] bg-black/[.05] p-1 pl-4 sm:w-[300px] sm:shrink-0"
        >
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQ("")}
            placeholder="Busca un curso…"
            aria-label="Buscar cursos"
            className="min-w-0 flex-1 bg-transparent py-2 text-[15px] placeholder:text-mute focus:outline-none"
          />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label="Borrar búsqueda" className="px-1.5 text-xl text-mute hover:text-ink">
              ×
            </button>
          )}
          <button type="submit" aria-label="Buscar" className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[#0a84ff] text-white transition hover:brightness-110">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </button>
        </form>
      </div>
    </>
  );
}
