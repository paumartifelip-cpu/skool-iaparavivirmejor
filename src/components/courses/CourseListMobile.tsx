"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Cover from "@/components/ui/Cover";
import { LockIcon } from "@/components/ui/icons";
import type { CourseCard as Course } from "@/lib/courses/queries";
import { lockLabel } from "@/lib/courses/course-lock";
import { SHELF_EMOJI } from "@/lib/courses/phases";
import { sounds } from "@/lib/core/fx";

type Item = Course & { locked: boolean };

const countText = (n: number, apps: boolean) => `${n} ${apps ? (n === 1 ? "app" : "apps") : n === 1 ? "curso" : "cursos"}`;

/**
 * Los cursos en el móvil: arriba, por dónde seguir; debajo, un cajón por apartado que se abre al tocarlo.
 * Al tocar un curso se entra directamente (en el ordenador sale antes su ventana).
 */
export default function CourseListMobile({
  next,
  groups,
  onLocked,
}: {
  next: Item | undefined;
  groups: { name: string; items: Item[]; apps?: boolean }[];
  /** Un curso cerrado no se puede abrir: se enseña su ventana, que dice por qué */
  onLocked: (c: Item) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  // Al abrir un cajón se cierra el otro: lo que se acaba de abrir no se queda fuera de la pantalla
  useEffect(() => {
    const el = open ? box.current?.querySelector<HTMLElement>("[data-abierto]") : null;
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    if (top < 70 || top > window.innerHeight * 0.5) window.scrollTo({ top: top + window.scrollY - 76, behavior: "smooth" });
  }, [open]);

  return (
    <div ref={box} className="sm:hidden">
      {next && (
        <Link href={`/classroom/${next.id}`} className="block rounded-[24px] bg-white p-4 shadow-[0_14px_34px_-18px_rgba(15,23,42,.3)] ring-1 ring-black/[.06]">
          <span className="flex items-center gap-3.5">
            <span className="block h-[68px] w-[112px] shrink-0 overflow-hidden rounded-[14px] bg-black/[.05]">
              <Cover src={next.cover} title={next.title} size="xs" loading="eager" className="h-full w-full" />
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold text-[#0060c2]">{next.done > 0 ? "Sigue con" : "Empieza por"}</span>
              <span className="block text-[18px] font-semibold leading-tight [overflow-wrap:anywhere]">{next.title}</span>
            </span>
          </span>
          <span className="mt-3.5 flex min-h-[58px] items-center justify-center rounded-full bg-ink text-[19px] font-bold text-white">{next.done > 0 ? "Continuar" : "Empezar"} →</span>
        </Link>
      )}

      <h2 className="mb-3 mt-7 text-[24px] font-semibold tracking-[-0.02em]">Todos los cursos</h2>
      <div className="space-y-3">
        {groups.map((g) => {
          const on = open === g.name;
          const done = g.items.filter((c) => c.total > 0 && c.done >= c.total).length;
          return (
            <section key={g.name} data-tour-shelf={g.name} data-abierto={on || undefined} className="overflow-hidden rounded-[22px] bg-white ring-1 ring-black/[.06]">
              <button
                type="button"
                aria-expanded={on}
                onClick={() => {
                  sounds.pop();
                  setOpen(on ? null : g.name);
                }}
                className="flex min-h-[72px] w-full items-center gap-3.5 px-4 py-2.5 text-left"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-page text-[26px]" aria-hidden>
                  {SHELF_EMOJI[g.name] ?? "📚"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[18px] font-semibold leading-tight">{g.name}</span>
                  <span className="block text-[14px] text-ink-2">{done === g.items.length ? "✓ Terminado" : countText(g.items.length, !!g.apps)}</span>
                </span>
                <svg viewBox="0 0 24 24" className={`h-7 w-7 shrink-0 text-ink-2 transition ${on ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {on && (
                <ul className="border-t border-black/[.08]">
                  {g.items.map((c) => (
                    <li key={c.id} className="border-b border-black/[.06] last:border-b-0">
                      <Row c={c} onLocked={onLocked} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Row({ c, onLocked }: { c: Item; onLocked: (c: Item) => void }) {
  const finished = c.total > 0 && c.done >= c.total;
  const lessons = c.total === 1 ? "1 lección" : `${c.total} lecciones`;
  const note = c.locked ? lockLabel(c, true) : finished ? "✓ Terminado" : c.done > 0 ? `${c.done} de ${lessons}` : c.total ? lessons : "Próximamente";
  const inner = (
    <>
      <span className="relative block h-[60px] w-[96px] shrink-0 overflow-hidden rounded-[12px] bg-black/[.05]">
        <Cover src={c.cover} title={c.title} size="xs" loading="lazy" className="h-full w-full" />
        {c.locked && (
          <span className="absolute inset-0 grid place-items-center bg-black/55 text-white">
            <LockIcon className="h-6 w-6" />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold leading-snug [overflow-wrap:anywhere]">{c.title}</span>
        <span className={`block text-[14px] ${finished ? "font-semibold text-[#1a7f37]" : "text-ink-2"}`}>{c.published ? note : `Oculto · ${note}`}</span>
      </span>
      <span className="shrink-0 text-[24px] text-ink-2" aria-hidden>
        ›
      </span>
    </>
  );
  const cls = "flex min-h-[84px] w-full items-center gap-3.5 px-4 py-3 text-left active:bg-page";
  return c.locked ? (
    <button type="button" onClick={() => onLocked(c)} className={cls}>
      {inner}
    </button>
  ) : (
    <Link prefetch={false} href={`/classroom/${c.id}`} className={cls}>
      {inner}
    </Link>
  );
}
