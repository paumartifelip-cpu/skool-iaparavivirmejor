"use client";

import { lockLabel } from "@/lib/courses/course-lock";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { sounds } from "@/lib/core/fx";
import type { CourseCard as Course } from "@/lib/courses/queries";
import CourseBadge from "@/components/courses/CourseBadge";
import { formalTitle } from "@/lib/core/text";
import { EyeOffIcon, LockIcon } from "@/components/ui/icons";
import CoursePreview from "@/components/courses/CoursePreview";
import WarmImages from "@/components/ui/WarmImages";
import Cover from "@/components/ui/Cover";
import AppCircles from "@/components/courses/AppCircles";
import { APPS_SHELF, isAppsShelf } from "@/lib/courses/apps";
import { phaseOf, PHASES, shelfRank } from "@/lib/courses/phases";

type Item = Course & { locked: boolean };
type Filter = "todos" | "curso" | "nuevo" | "hecho";

const pctOf = (c: Course) => (c.total ? Math.round((c.done / c.total) * 100) : 0);
const stateOf = (c: Course): Exclude<Filter, "todos"> => (c.total > 0 && c.done >= c.total ? "hecho" : c.done > 0 ? "curso" : "nuevo");
const nameOf = (c: Course, classic: boolean) => (classic ? c.formal_title || formalTitle(c.title) : c.title);

/**
 * Vista ilustrada de los cursos, como la biblioteca de una consola:
 * arriba el curso elegido a lo grande; al pasar por cada portada, cambia.
 * Con `classic` es la vista clásica: sin imágenes, con títulos formales y en lista.
 */
export default function CourseConsole({
  courses,
  toolbar,
  top,
  footer,
  classic = false,
}: {
  courses: Item[];
  toolbar: React.ReactNode;
  /** Encima de todo: «Tu siguiente paso». */
  top?: React.ReactNode;
  footer?: React.ReactNode;
  classic?: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("todos");
  // Al entrar: el curso que tienes a medias (o el primero que puedes empezar)
  const start = useMemo(
    () => courses.find((c) => !c.locked && stateOf(c) === "curso") ?? courses.find((c) => !c.locked && stateOf(c) === "nuevo") ?? courses[0],
    [courses],
  );
  const [focusId, setFocusId] = useState<string | null>(null);
  // Al pulsar un curso no se entra: se abre su ventana (portada, de qué va, sus bloques) con «Entrar»
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = courses.find((c) => c.id === openId);
  const close = useCallback(() => setOpenId(null), []);
  const open = (c: Item) => (setOpenId(c.id), sounds.pop());
  const focus = courses.find((c) => c.id === focusId) ?? start;
  const shown = filter === "todos" ? courses : courses.filter((c) => stateOf(c) === filter);
  const count = (f: Exclude<Filter, "todos">) => courses.filter((c) => stateOf(c) === f).length;
  // Por pasos (las fases de phases.ts, las mismas del Plan de estudios) y, dentro, por apartados
  const phases = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const c of shown) {
      if (isAppsShelf(c.shelf)) continue; // las apps van aparte, al final
      const name = c.shelf?.trim() || "Biblioteca";
      (m.get(name) ?? m.set(name, []).get(name)!).push(c);
    }
    const groups = [...m].map(([name, items]) => ({ name, items })).sort((a, b) => shelfRank(a.name) - shelfRank(b.name));
    return PHASES.map((p) => ({ ...p, groups: groups.filter((g) => phaseOf(g.name).key === p.key) })).filter((p) => p.groups.length);
  }, [shown]);
  const apps = shown.filter((c) => isAppsShelf(c.shelf));
  const finished = count("hecho");

  function hover(c: Item) {
    if (c.id === focus?.id) return;
    setFocusId(c.id);
    sounds.pop();
  }

  return (
    <div className="game-light">
      {/* Las portadas, ya descargadas antes de llegar a ellas (si no, al bajar salen en blanco un segundo) */}
      <WarmImages urls={courses.map((c) => c.cover)} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] font-semibold tracking-[-0.03em] sm:text-[40px]">Cursos</h1>
          <p className="mt-1 text-[15px] text-mute">
            {finished} de {courses.length} terminados · cada curso terminado te da su cromo
          </p>
        </div>
        {toolbar}
      </div>

      {top && <div className="mb-4">{top}</div>}

      {focus && <Showcase c={focus} classic={classic} num={courses.indexOf(focus) + 1} />}

      {/* Pestañas de biblioteca */}
      <nav className="mt-10 flex gap-2 overflow-x-auto [scrollbar-width:none]">
        {(
          [
            ["todos", "Todos", courses.length],
            ["curso", "Empezados", count("curso")],
            ["nuevo", "Sin empezar", count("nuevo")],
            ["hecho", "Terminados", finished],
          ] as [Filter, string, number][]
        ).map(([f, label, n]) => (
          <button
            key={f}
            onClick={() => (setFilter(f), sounds.pop())}
            className={`relative shrink-0 rounded-full px-4 py-2 text-[15px] font-medium transition ${filter === f ? "bg-ink text-white" : "text-mute hover:bg-black/[.05] hover:text-ink"}`}
          >
            {label} <span className={`text-[13px] ${filter === f ? "text-white/60" : "text-mute"}`}>{n}</span>
          </button>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className="mt-8 p-10 text-center text-mute">No hay cursos aquí todavía.</p>
      ) : classic ? (
        <ul className="mt-6 space-y-3">
          {shown.map((c) => {
            const pct = pctOf(c);
            const num = String(courses.indexOf(c) + 1).padStart(2, "0");
            const row = (
              <div className="grid grid-cols-[44px_1fr] items-center gap-x-4 gap-y-2 px-5 py-4 md:grid-cols-[60px_1fr_130px_190px]">
                <span className="font-serif text-[24px] tabular-nums text-mute">{num}</span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {!c.published && <EyeOffIcon className="h-4 w-4 shrink-0 text-mute" />}
                    {c.locked && <LockIcon className="h-4 w-4 shrink-0 text-mute" />}
                    <h3 className="truncate font-serif text-[19px] font-semibold tracking-tight">{nameOf(c, true)}</h3>
                    {stateOf(c) === "hecho" && <span className="shrink-0 rounded-full bg-[#34c759]/15 px-2 py-0.5 text-[12px] font-bold text-[#1f8a3b]">✓ Terminado</span>}
                    {stateOf(c) !== "hecho" && <CourseBadge badge={c.badge} className="!static shrink-0 !shadow-none" />}
                  </div>
                  {c.description && <p className="mt-0.5 line-clamp-1 text-[14px] text-ink-2">{c.description}</p>}
                  {c.locked && <p className="mt-0.5 text-[12px] text-mute">{lockLabel(c)}</p>}
                </div>
                <span className="col-start-2 text-[14px] text-ink-2 md:col-start-auto">
                  {c.total} {c.total === 1 ? "lección" : "lecciones"}
                </span>
                <div className="col-start-2 flex items-center gap-3 md:col-start-auto">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/10">
                    <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-10 text-right text-[13px] tabular-nums text-mute">{pct} %</span>
                </div>
              </div>
            );
            const cls = "game-tile block rounded-[18px] bg-white tile-row";
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => open(c)}
                  onMouseEnter={() => hover(c)}
                  onFocus={() => hover(c)}
                  data-on={c.id === focus?.id}
                  className={`${cls} w-full text-left ${c.locked ? "opacity-70" : ""}`}
                >
                  {row}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-8 space-y-14">
          {phases.map((p) => {
            // Un solo apartado con el nombre del paso: basta un título. Varios: el paso arriba y cada apartado debajo.
            const single = p.groups.length === 1 && p.groups[0].name === p.fun.title;
            const head = (
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[.16em] text-[#0071e3]">{p.fun.label}</p>
                <h2 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.02em]">{p.fun.title}</h2>
                <p className="mt-1 text-[15px] text-mute">{p.fun.summary}</p>
              </div>
            );
            return (
              <div key={p.key} id={`paso-${p.key}`} className="scroll-mt-32 space-y-10">
                {!single && head}
                {p.groups.map((g) => (
              <section key={g.name} data-tour-shelf={g.name} className="scroll-mt-24">
                <div className="mb-5 flex items-end justify-between gap-4 border-b border-black/[.08] pb-3">
                  {single ? head : <h3 className="text-[21px] font-semibold tracking-[-0.02em]">{g.name}</h3>}
                <span className="shrink-0 whitespace-nowrap pb-1 text-[14px] text-mute">
                  {g.items.length} {g.items.length === 1 ? "curso" : "cursos"}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {g.items.map((c) => {
            const pct = pctOf(c);
            const tile = (
              <>
                <div className="relative aspect-[16/9] overflow-hidden rounded-[18px] bg-black/[.04]">
                  <Cover src={c.cover} title={c.title} draggable={false} loading={courses.indexOf(c) < 9 ? "eager" : "lazy"} className="h-full w-full" />
                  {c.published && !c.locked && <CourseBadge badge={c.badge} className="left-3 top-3" />}
                  {c.locked && (
                    <div className="absolute inset-0 grid place-items-center bg-black/60 text-white">
                      <span className="flex flex-col items-center gap-1 text-[14px] font-medium">
                        <LockIcon className="h-7 w-7" />
                        {lockLabel(c, true)}
                      </span>
                    </div>
                  )}
                  {stateOf(c) === "hecho" && <span className="absolute right-3 top-3 rounded-full bg-[#34c759] px-2.5 py-1 text-[12px] font-bold text-white">✓ Terminado</span>}
                  {!c.published && <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-[12px] font-semibold text-white">Oculto</span>}
                  {/* Progreso, en el borde de abajo de la portada */}
                  {pct > 0 && pct < 100 && (
                    <span className="absolute inset-x-0 bottom-0 h-[4px] bg-black/40">
                      <span className="block h-full bg-white" style={{ width: `${pct}%` }} />
                    </span>
                  )}
                </div>
                <p className="mt-3 truncate px-1 text-[16px] font-semibold">{c.title}</p>
                <p className="px-1 text-[13px] text-mute">
                  {c.total ? (pct > 0 ? `${c.done} de ${c.total} lecciones` : `${c.total} lecciones`) : "Próximamente"}
                </p>
              </>
            );
            return (
              <button
                type="button"
                key={c.id}
                onClick={() => open(c)}
                onMouseEnter={() => hover(c)}
                onFocus={() => hover(c)}
                data-on={c.id === focus?.id}
                className="game-tile block w-full rounded-[18px] text-left"
              >
                {tile}
              </button>
            );
          })}
                </div>
              </section>
                ))}
              </div>
            );
          })}
          {apps.length > 0 && (
            <section id="apps" data-tour-shelf={APPS_SHELF} className="scroll-mt-24">
              <div className="mb-6 flex items-end justify-between gap-4 border-b border-black/[.08] pb-3">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[.16em] text-mute">Herramientas</p>
                  <h2 className="mt-1 text-[24px] font-semibold tracking-[-0.02em]">{APPS_SHELF}</h2>
                </div>
                <span className="shrink-0 whitespace-nowrap pb-1 text-[14px] text-mute">
                  {apps.length} {apps.length === 1 ? "app" : "apps"}
                </span>
              </div>
              <AppCircles apps={apps} onOpen={(id) => open(apps.find((a) => a.id === id)!)} />
            </section>
          )}
        </div>
      )}

      {footer && <div className="mt-12">{footer}</div>}

      {opened && <CoursePreview key={opened.id} c={opened} onClose={close} />}
    </div>
  );
}

/** El curso elegido a lo grande, como la portada del juego en la consola. */
function Showcase({ c, classic, num }: { c: Item; classic: boolean; num: number }) {
  const pct = pctOf(c);
  const st = stateOf(c);
  const cta = c.locked ? null : st === "hecho" ? "Repasar" : st === "curso" ? "Continuar" : "Empezar";
  return (
    <section className="relative isolate min-h-[440px] overflow-hidden rounded-[32px] [transform:translateZ(0)]">
      {c.cover && !classic && (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={c.id} src={c.cover} alt="" className="album-bg absolute -inset-16 h-[calc(100%+8rem)] w-[calc(100%+8rem)] max-w-none object-cover" style={{ filter: "blur(40px) saturate(1.4)" }} />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,.96)_0%,rgba(255,255,255,.82)_45%,rgba(255,255,255,.45)_100%)]" />
      <div className="relative grid min-h-[440px] items-center gap-8 p-8 sm:p-12 lg:grid-cols-[1fr_minmax(0,500px)]">
        <div key={c.id} className="cr-rise min-w-0">
          <p className="text-[14px] font-medium text-mute">
            {st === "curso" ? "Sigue donde lo dejaste" : st === "hecho" ? "✓ Curso terminado" : c.locked ? "Bloqueado" : "Curso"}
            {c.shelf ? ` · ${c.shelf}` : ""}
          </p>
          <h2 className={`mt-2 text-[36px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[48px] ${classic ? "font-serif" : ""}`}>{nameOf(c, classic)}</h2>
          {c.description && <p className="mt-3 line-clamp-3 max-w-[560px] text-[17px] leading-relaxed text-ink/75">{c.description}</p>}

          {c.total > 0 && (
            <div className="mt-6 max-w-[440px]">
              <div className="flex justify-between text-[14px] text-ink/70">
                <span>{pct > 0 ? `${pct} % hecho` : "Aún no lo has empezado"}</span>
                <b className="text-ink">
                  {c.done} / {c.total} lecciones
                </b>
              </div>
              <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-black/10">
                <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-4">
            {cta ? (
              <Link href={`/classroom/${c.id}`} className="rounded-full bg-ink px-8 py-3 text-white text-[17px] font-semibold transition hover:scale-[1.03]">
                ▶ {cta}
              </Link>
            ) : (
              <span className="flex items-center gap-2 rounded-full bg-black/[.05] px-5 py-3 text-[15px]">
                <LockIcon className="h-4 w-4" /> {lockLabel(c)}
              </span>
            )}
            {c.card_name && c.card_active ? (
              <span className="flex items-center gap-3 rounded-full bg-white/80 py-1.5 pl-1.5 pr-4 text-[14px] ring-1 ring-black/10">
                {c.card_image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={c.card_image}
                    alt=""
                    className="h-10 w-10 rounded-full object-cover"
                    style={{ objectPosition: `50% ${c.card_focus ?? 30}%`, filter: st === "hecho" ? undefined : "blur(3px) grayscale(.4)" }}
                  />
                )}
                <span>
                  <span className="block text-[12px] text-mute">{st === "hecho" ? "Tu cromo" : "Al terminarlo ganas"}</span>
                  <b>{st === "hecho" ? c.card_name : "Un cromo nuevo 🎴"}</b>
                </span>
              </span>
            ) : null}
          </div>
        </div>

        {classic ? (
          <div key={`n${c.id}`} className="cr-rise hidden text-center lg:block">
            <span className="block font-serif text-[200px] font-semibold leading-none tracking-tight text-black/[.06]">{String(num).padStart(2, "0")}</span>
            <span className="mt-2 block text-[14px] font-medium text-mute">
              {c.total} {c.total === 1 ? "lección" : "lecciones"}
            </span>
          </div>
        ) : (
          <div key={`i${c.id}`} className="cr-rise hidden overflow-hidden rounded-[24px] lg:block">
            <Cover src={c.cover} title={c.title} size="lg" className="aspect-[16/9] w-full" />
          </div>
        )}
      </div>
    </section>
  );
}
