import Link from "next/link";
import IntentLink from "@/components/ui/IntentLink";
import { LockIcon } from "@/components/ui/icons";
import type { Character } from "@/lib/courses/master";
import { PHASES } from "@/lib/courses/phases";

type Course = { code: string; title: string; character: Character; href: string; about: string; tests: number; total: number; done: number; locked: boolean };
type Module = { id: string; phase: string; label: string; title: string; summary: string; courses: Course[] };

const BADGE: Record<Character, string> = {
  Obligatoria: "bg-[#e8f0fe] text-[#174ea6]",
  Optativa: "bg-[#f1f3f4] text-[#3c4043]",
  Complementaria: "bg-[#e6f4ea] text-[#137333]",
};
const SHORT: Record<Character, string> = { Obligatoria: "OB", Optativa: "OP", Complementaria: "CO" };

/**
 * Vista «Máster»: el programa como el plan de estudios de un máster universitario.
 * Fases → módulos → asignaturas, cada una con su ficha: qué se aprende, sesiones, cómo se evalúa y tu progreso.
 */
export default function MasterPlan({ modules, isAdmin, toolbar }: { modules: Module[]; isAdmin: boolean; toolbar?: React.ReactNode }) {
  const all = modules.flatMap((m) => m.courses);
  const sessions = all.reduce((n, c) => n + c.total, 0);
  const done = all.reduce((n, c) => n + c.done, 0);
  const pct = sessions ? Math.round((done / sessions) * 100) : 0;
  const phases = PHASES.map((p) => ({ ...p, modules: modules.filter((m) => m.phase === p.key) })).filter((p) => p.modules.length);
  return (
    <div className="text-[#202124]">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-[5] bg-white" />

      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-[#e3e3e3] pb-8 max-sm:gap-4 max-sm:pb-5">
        <div className="max-w-[640px]">
          <p className="text-[13px] font-semibold uppercase tracking-[.16em] text-[#1a73e8]">Programa máster</p>
          <h1 className="mt-2 text-[34px] font-semibold leading-[1.1] tracking-[-0.02em] sm:text-[42px]">Plan de estudios</h1>
          <p className="mt-3 max-sm:hidden text-[16px] leading-relaxed text-[#5f6368]">
            {all.length} asignaturas · {sessions} sesiones. Haz las fases en orden: primero las asignaturas obligatorias (OB) y después la especialidad (OP)
            que más te interese.
          </p>
        </div>
        <div className="flex flex-col items-start gap-4 max-sm:w-full sm:items-end">
          {toolbar}
          <div className="w-[260px] max-sm:w-full">
            <div className="flex items-baseline justify-between text-[13px] text-[#5f6368]">
              <span>Tu progreso</span>
              <span className="tabular-nums">
                {done} de {sessions} sesiones
              </span>
            </div>
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[#e8eaed]">
              <span className="block h-full rounded-full bg-[#1a73e8]" style={{ width: `${pct}%` }} />
            </span>
          </div>
        </div>
      </header>

      {/* Índice de fases */}
      <nav aria-label="Fases del máster" className="flex max-sm:hidden gap-2 overflow-x-auto py-5 [scrollbar-width:none]">
        {phases.map((p) => (
          <a
            key={p.key}
            href={`#fase-${p.key}`}
            className="shrink-0 rounded-full border border-[#dadce0] px-3.5 py-1.5 text-[13px] font-medium text-[#3c4043] hover:bg-[#f8f9fa]"
          >
            {/^Fase/.test(p.master.label) ? `${p.master.label} · ` : ""}
            {p.master.title}
          </a>
        ))}
      </nav>

      <div className="flex flex-col gap-16 max-sm:gap-10 max-sm:pt-6 pb-10 pt-4">
        {phases.map((p) => (
          <div key={p.key} id={`fase-${p.key}`} className="scroll-mt-28">
            <div className="border-b-2 border-[#202124] pb-4">
              <p className="text-[13px] font-semibold uppercase tracking-[.16em] text-[#1a73e8]">{p.master.label}</p>
              <h2 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.02em] sm:text-[32px]">{p.master.title}</h2>
              <p className="mt-1.5 max-sm:hidden text-[16px] text-[#5f6368]">{p.master.summary}</p>
            </div>
            <div className="mt-8 max-sm:mt-5 flex flex-col gap-10 max-sm:gap-7">
        {p.modules.map((m) => {
          const mSessions = m.courses.reduce((n, c) => n + c.total, 0);
          const mOb = m.courses.filter((c) => c.character === "Obligatoria").length;
          return (
            <section key={m.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-[720px]">
                  {m.label && <p className="text-[12px] font-semibold uppercase tracking-[.14em] text-[#5f6368]">{m.label}</p>}
                  {m.title !== p.master.title && <h3 className="mt-1 text-[21px] font-semibold leading-tight tracking-[-0.01em]">{m.title}</h3>}
                  {m.summary && p.modules.length > 1 && <p className="max-sm:hidden mt-1.5 text-[15px] text-[#5f6368]">{m.summary}</p>}
                </div>
                <div className="flex max-sm:hidden items-center gap-3 pt-1 text-[13px] text-[#5f6368]">
                  <span className="tabular-nums">
                    {m.courses.length} {m.courses.length === 1 ? "asignatura" : "asignaturas"}
                    {mOb ? ` (${mOb} ${mOb === 1 ? "obligatoria" : "obligatorias"})` : ""} · {mSessions} sesiones
                  </span>
                </div>
              </div>

              <div className="mt-5 overflow-hidden rounded-[12px] border border-[#e3e3e3]">
                <div className="hidden grid-cols-[64px_1fr_44px_72px_120px] gap-3 border-b lg:grid-cols-[84px_1fr_64px_96px_160px] lg:gap-4 border-[#e3e3e3] bg-[#f8f9fa] px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[.08em] text-[#5f6368] sm:grid">
                  <span>Código</span>
                  <span>Asignatura</span>
                  <span title="Carácter: OB obligatoria, OP optativa, CO complementaria">Tipo</span>
                  <span className="text-right">Sesiones</span>
                  <span>Progreso</span>
                </div>
                <ul>
                  {m.courses.map((c) => {
                    const pc = c.total ? Math.round((c.done / c.total) * 100) : 0;
                    const finished = c.total > 0 && c.done >= c.total;
                    return (
                      <li key={c.code} className="border-b border-[#f1f3f4] last:border-b-0">
                        <IntentLink
                          href={c.href}
                          className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-4 transition-colors hover:bg-[#f8f9fa] sm:grid-cols-[64px_1fr_44px_72px_120px] sm:gap-x-3 lg:grid-cols-[84px_1fr_64px_96px_160px] lg:gap-x-4"
                        >
                          <span className="order-2 col-span-2 text-[12px] font-medium tabular-nums text-[#5f6368] sm:order-none sm:col-span-1 sm:text-[13px]">
                            {c.code}
                            <span className="sm:hidden"> · {c.total} sesiones</span>
                          </span>
                          <span className="order-1 col-span-2 flex items-center gap-2 text-[16px] font-medium leading-snug sm:order-none sm:col-span-1">
                            {c.locked && (
                              <>
                                <LockIcon className="h-4 w-4 shrink-0 text-[#80868b]" />
                                <span className="sr-only">Bloqueada:</span>
                              </>
                            )}
                            <span className="min-w-0">
                              <span className={`block ${c.locked ? "text-[#5f6368]" : ""}`}>{c.title}</span>
                              {c.about && <span className="mt-1 max-sm:hidden block text-[14px] font-normal leading-snug text-[#5f6368]">{c.about}</span>}
                              <span className="mt-1 max-sm:hidden block text-[13px] font-normal leading-snug text-[#5f6368]">
                                <b className="font-semibold text-[#3c4043]">Evaluación:</b>{" "}
                                {c.tests === 0 ? "completar las sesiones" : c.tests === c.total ? "test en cada sesión" : `${c.tests} ${c.tests === 1 ? "sesión" : "sesiones"} con test`}
                              </span>
                            </span>
                          </span>
                          <span className="order-2 hidden sm:order-none sm:block">
                            <span title={c.character} className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${BADGE[c.character]}`}>
                              {SHORT[c.character]}
                            </span>
                          </span>
                          <span className="order-3 hidden text-right text-[14px] tabular-nums text-[#5f6368] sm:order-none sm:block">{c.total}</span>
                          <span className="order-3 col-span-2 flex items-center gap-3 sm:order-none sm:col-span-1">
                            <span className="h-1 flex-1 overflow-hidden rounded-full bg-[#e8eaed]">
                              <span className={`block h-full rounded-full ${finished ? "bg-[#188038]" : "bg-[#1a73e8]"}`} style={{ width: `${pc}%` }} />
                            </span>
                            <span className={`w-10 text-right text-[13px] tabular-nums ${finished ? "font-medium text-[#188038]" : "text-[#5f6368]"}`}>
                              {finished ? "✓" : `${pc} %`}
                            </span>
                          </span>
                        </IntentLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>
          );
        })}
            </div>
          </div>
        ))}
        {isAdmin && (
          <div className="rounded-[12px] border border-dashed border-[#f29900] bg-[#fef7e0] px-5 py-4">
            <p className="text-[13px] font-semibold uppercase tracking-[.14em] text-[#b06000]">Fase 6 · Solo lo ves tú</p>
            <p className="mt-1 text-[18px] font-semibold">Proyecto final</p>
            <p className="mt-1 text-[14px] text-[#5f6368]">Todavía no existe. Los alumnos no ven esta fase hasta que tenga contenido.</p>
          </div>
        )}
      </div>

      <p className="border-t border-[#e3e3e3] pt-5 text-[13px] text-[#80868b]">
        Los títulos de esta vista son los del plan de estudios. En las demás vistas verás los nombres originales de cada curso.{" "}
        <Link href="#fase-bienvenida" className="underline">
          Volver arriba
        </Link>
      </p>
    </div>
  );
}
