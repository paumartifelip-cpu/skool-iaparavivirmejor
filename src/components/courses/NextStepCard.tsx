"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { chooseGoal } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";

type RouteInfo = { key: string; emoji: string; goal: string; win: string; bg: string };
type Step = { lessonId: string; courseId: string; course: string; title: string; done: boolean };
type Next = { lessonId: string; courseId: string; course: string; title: string };

export type NextStepData =
  | { mode: "pick" }
  | { mode: "route"; route: RouteInfo; steps: Step[] }
  | { mode: "next"; next: Next | null; finished: { goal: string; win: string; emoji: string } | null };

const href = (s: { courseId: string; lessonId: string }) => `/classroom/${s.courseId}?md=${s.lessonId}`;

/**
 * La ruta personalizada, discreta: un botoncito a la derecha encima de los cursos.
 * Solo se despliega (elegir objetivo, seguir la ruta o el siguiente paso) si se pulsa.
 */
export default function NextStepCard({ data, routes, dark }: { data: NextStepData; routes: RouteInfo[]; dark: boolean }) {
  const [open, setOpen] = useState(false);
  let label = "Tu ruta personalizada";
  if (data.mode === "route") {
    const doneCount = data.steps.filter((s) => s.done).length;
    label = `${data.route.emoji} Tu ruta · ${doneCount}/${data.steps.length}`;
  } else if (data.mode === "next") {
    label = data.finished ? `🏆 Ruta completada` : "Tu siguiente paso";
  }
  const pill = dark
    ? "bg-white/[.06] text-white/70 ring-white/10 hover:bg-white/10 hover:text-white"
    : "bg-black/[.04] text-mute ring-black/[.06] hover:bg-black/[.07] hover:text-ink";
  return (
    <div>
      <div className="flex justify-end">
        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium ring-1 transition ${pill}`}
        >
          {data.mode === "pick" && <span aria-hidden>🧭</span>}
          {label}
          <span aria-hidden className={`text-[10px] transition ${open ? "rotate-180" : ""}`}>▼</span>
        </button>
      </div>
      {open && (
        <div className="mt-3">
          <Panel data={data} routes={routes} dark={dark} onClose={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

function Panel({ data, routes, dark, onClose }: { data: NextStepData; routes: RouteInfo[]; dark: boolean; onClose: () => void }) {
  const [picking, setPicking] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function pick(key: string) {
    setError(null);
    start(async () => {
      try {
        await chooseGoal(key);
        setPicking(false);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  const card = dark
    ? "bg-white/[.06] text-white ring-1 ring-white/10"
    : "bg-white text-ink";
  const mute = dark ? "text-white/60" : "text-mute";
  const ghost = dark ? "text-white/60 hover:text-white" : "text-mute hover:text-ink";
  const cta = `inline-flex shrink-0 items-center gap-2 rounded-full px-6 py-3 text-[16px] font-semibold transition hover:scale-[1.03] ${dark ? "bg-white text-ink" : "bg-ink text-white"}`;

  if (data.mode === "pick" || picking) {
    return (
      <section className={`rounded-[28px] p-6 sm:p-7 ${card}`} aria-busy={pending}>
        <p className={`${dark ? "text-[14px] font-medium text-white/55" : "text-[14px] font-medium text-mute"}`}>Tu primera semana</p>
        <h2 className="mt-1.5 text-[26px] font-bold leading-tight tracking-[-0.025em] sm:text-[30px]">¿Qué quieres conseguir con la IA?</h2>
        <p className={`mt-1.5 max-w-[640px] text-[15px] ${mute}`}>
          Elige uno y te preparo una ruta de 5 lecciones que acaba en algo real. Puedes cambiarlo cuando quieras.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {routes.map((r) => (
            <button
              key={r.key}
              disabled={pending}
              onMouseEnter={() => sounds.pop()}
              onClick={() => pick(r.key)}
              className="game-tile group relative flex min-h-[150px] flex-col justify-between overflow-hidden rounded-[22px] p-4 text-left text-white shadow-[0_10px_24px_-18px_rgba(0,0,0,.5)] transition disabled:opacity-60"
              style={{ background: r.bg }}
            >
              <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_10%,rgba(255,255,255,.3),transparent_60%)]" />
              <span className="relative text-[40px] leading-none drop-shadow-[0_6px_14px_rgba(0,0,0,.35)] transition group-hover:scale-110">{r.emoji}</span>
              <span className="relative">
                <b className="block text-[16px] leading-tight">{r.goal}</b>
                <span className="mt-1 block text-[12.5px] leading-snug text-white/80">🏆 {r.win}</span>
              </span>
            </button>
          ))}
        </div>
        {error && <p className="mt-3 text-[14px] text-badge">{error}</p>}
        <div className="mt-4 flex justify-end gap-4 text-[14px] font-medium">
          {picking ? (
            <button onClick={() => setPicking(false)} className={ghost}>
              Cancelar
            </button>
          ) : (
            <button disabled={pending} onClick={() => { pick("none"); onClose(); }} className={ghost}>
              Ahora no, solo quiero mirar
            </button>
          )}
        </div>
      </section>
    );
  }

  if (data.mode === "route") {
    const { route, steps } = data;
    const i = steps.findIndex((s) => !s.done);
    const cur = steps[i];
    const doneCount = steps.filter((s) => s.done).length;
    return (
      <section className={`relative overflow-hidden rounded-[28px] p-6 sm:p-7 ${card}`}>
        <div className="flex flex-col gap-6 md:flex-row md:items-center">
          <span
            className="relative grid h-[84px] w-[84px] shrink-0 place-items-center overflow-hidden rounded-[24px] text-[44px] shadow-[0_16px_34px_-14px_rgba(0,0,0,.5)]"
            style={{ background: route.bg }}
            aria-hidden
          >
            <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_15%,rgba(255,255,255,.35),transparent_55%)]" />
            <span className="relative">{route.emoji}</span>
          </span>
          <div className="min-w-0 flex-1">
            <p className={`${dark ? "text-[14px] font-medium text-white/55" : "text-[14px] font-medium text-mute"}`}>
              Tu ruta · {route.goal} · {doneCount} de {steps.length}
            </p>
            <h2 className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em] sm:text-[26px]">
              Paso {i + 1}: {cur.title}
            </h2>
            <p className={`mt-0.5 text-[14px] ${mute}`}>{cur.course}</p>
            {/* Los 5 pasos: hechos, el de ahora y los que faltan */}
            <ol className="mt-4 flex gap-1.5" aria-label="Pasos de tu ruta">
              {steps.map((s, k) => (
                <li key={s.lessonId} className="flex-1">
                  <Link
                    href={href(s)}
                    title={`${k + 1}. ${s.title}${s.done ? " ✓" : ""}`}
                    className={`block h-2 rounded-full transition hover:opacity-80 ${
                      s.done
                        ? "bg-[linear-gradient(90deg,#0a84ff,#8b5cf6)]"
                        : k === i
                          ? "bg-[#0a84ff]/30 ring-2 ring-[#0a84ff]"
                          : dark
                            ? "bg-white/15"
                            : "bg-black/10"
                    }`}
                  />
                </li>
              ))}
            </ol>
            <p className={`mt-2.5 text-[13.5px] ${mute}`}>
              🏆 Al acabar: <b className={dark ? "text-white" : "text-ink"}>{route.win}</b>
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-2.5 md:items-end">
            <Link href={href(cur)} className={cta}>
              ▶ {doneCount ? "Seguir" : "Empezar"}
            </Link>
            <button onClick={() => setPicking(true)} className={`text-[13px] font-medium ${ghost}`}>
              Cambiar objetivo
            </button>
          </div>
        </div>
      </section>
    );
  }

  const { next, finished } = data;
  return (
    <section className={`rounded-[28px] p-6 sm:p-7 ${card}`}>
      {finished && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-[linear-gradient(90deg,rgba(255,205,46,.22),rgba(255,159,10,.12))] px-4 py-3">
          <span className="text-[28px]">🏆</span>
          <p className="min-w-0 flex-1 text-[15px]">
            <b>¡Ruta completada!</b> {finished.emoji} {finished.goal}: {finished.win}.
          </p>
          <button onClick={() => setPicking(true)} className="rounded-full bg-black/[.06] px-4 py-1.5 text-[14px] font-semibold hover:bg-black/10">
            Elegir otra ruta
          </button>
        </div>
      )}
      {next ? (
        <div className="flex flex-col gap-4 md:flex-row md:items-center">
          <div className="min-w-0 flex-1">
            <p className={`${dark ? "text-[14px] font-medium text-white/55" : "text-[14px] font-medium text-mute"}`}>Tu siguiente paso</p>
            <h2 className="mt-1 truncate text-[22px] font-bold leading-tight tracking-[-0.02em] sm:text-[26px]">{next.title}</h2>
            <p className={`mt-0.5 text-[14px] ${mute}`}>{next.course}</p>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-2.5 md:items-end">
            <Link href={href(next)} className={cta}>
              ▶ Seguir
            </Link>
            {!finished && (
              <button onClick={() => setPicking(true)} className={`text-[13px] font-medium ${ghost}`}>
                Elegir un objetivo
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className={`text-[15px] ${mute}`}>Has visto todas las lecciones. ¡Enhorabuena! 🎉</p>
      )}
    </section>
  );
}
