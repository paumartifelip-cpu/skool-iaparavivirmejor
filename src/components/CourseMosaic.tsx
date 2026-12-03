"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CourseCard } from "@/lib/queries";
import { LockIcon } from "./icons";

type Course = CourseCard & { locked: boolean };

/** Quita acentos y mayúsculas para buscar «cine» y encontrar «Cíne». */
const norm = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Vista «Mosaico»: todas las portadas a pantalla completa, pegadas; la que tiene el cursor se agranda. */
export default function CourseMosaic({
  courses,
  toolbar,
}: {
  courses: Course[];
  toolbar?: React.ReactNode;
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

  // La portada crece hacia dentro de la pantalla: las de los bordes no se cortan.
  function setOrigin(e: React.MouseEvent<HTMLElement>) {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x =
      r.left < 8
        ? "left"
        : r.right > window.innerWidth - 8
          ? "right"
          : "center";
    el.style.transformOrigin = `${x} center`;
  }

  return (
    <>
      <div
        data-cine
        className="relative left-1/2 -my-8 min-h-[calc(100vh-64px)] w-screen -translate-x-1/2 bg-[#141414] pb-32 text-white md:-my-10"
      >
        <div className="flex items-center justify-between gap-3 px-6 py-4 md:px-10">
          <span className="text-[14px] text-white/55">
            {q
              ? `${shown.length} de ${courses.length} cursos`
              : `${courses.length} cursos`}
          </span>
          {toolbar}
        </div>

        {shown.length ? (
          <div className="grid grid-cols-1 gap-[3px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 [&:has(>a:hover)>a:not(:hover)]:brightness-[0.6]">
            {shown.map((c) => {
              const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
              const tile = (
                <>
                  {c.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={c.cover}
                      alt=""
                      draggable={false}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center bg-[#222] p-6 text-center text-xl font-bold">
                      {c.title}
                    </div>
                  )}
                  {c.locked && (
                    <div className="absolute inset-0 grid place-items-center bg-black/60 text-sm font-medium">
                      <div className="flex flex-col items-center gap-1">
                        <LockIcon className="h-7 w-7" />
                        {c.access === "level"
                          ? `Se desbloquea en el nivel ${c.min_level}`
                          : "Curso privado"}
                      </div>
                    </div>
                  )}
                  {!c.published && (
                    <span className="absolute left-2 top-2 rounded bg-black/70 px-2 py-0.5 text-[12px]">
                      Borrador
                    </span>
                  )}
                  {pct > 0 && (
                    <div
                      className="absolute inset-x-0 bottom-0 h-[5px] bg-black/50"
                      title={`${pct} % visto`}
                    >
                      <div
                        className={`h-full ${pct >= 100 ? "bg-[#34a853]" : "bg-[#e50914]"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </>
              );
              const cls =
                "relative block aspect-video overflow-hidden bg-[#222] transition duration-300 ease-out hover:z-10 hover:scale-[1.14] hover:rounded-lg hover:shadow-[0_18px_50px_rgba(0,0,0,0.75)] focus-visible:z-10 focus-visible:scale-[1.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:hover:scale-100";
              return c.locked ? (
                <a
                  key={c.id}
                  aria-disabled
                  title={c.title}
                  onMouseEnter={setOrigin}
                  className={`${cls} cursor-not-allowed`}
                >
                  {tile}
                </a>
              ) : (
                <Link
                  key={c.id}
                  href={`/classroom/${c.id}`}
                  title={c.title}
                  draggable={false}
                  onMouseEnter={setOrigin}
                  className={cls}
                >
                  {tile}
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="px-6 py-24 text-center text-lg text-white/60">
            No hay ningún curso con «{q}».{" "}
            <button
              onClick={() => setQ("")}
              className="underline hover:text-white"
            >
              Ver todos
            </button>
          </p>
        )}
      </div>

      {/* Fuera del bloque de ancho completo: su «transform» impediría que el buscador se quede fijo abajo. */}
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          input.current?.blur();
        }}
        className="fixed bottom-6 left-1/2 z-30 flex w-[min(720px,calc(100vw-32px))] -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/10 bg-[#1c1c1e]/90 p-2 pl-5 shadow-[0_20px_60px_rgba(0,0,0,0.6)] backdrop-blur-xl"
      >
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setQ("")}
          placeholder="Busca un curso…"
          aria-label="Buscar cursos"
          className="min-w-0 flex-1 bg-transparent py-2 text-[16px] text-white placeholder:text-white/45 focus:outline-none"
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ("")}
            aria-label="Borrar búsqueda"
            className="px-2 text-xl text-white/50 hover:text-white"
          >
            ×
          </button>
        )}
        <button
          type="submit"
          aria-label="Buscar"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#e4ff3a] text-black transition hover:brightness-110"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </button>
      </form>
    </>
  );
}
