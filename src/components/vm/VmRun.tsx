"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { vmAnswer, vmCut, vmStep } from "@/lib/core/client-actions";
import { haptic, sounds } from "@/lib/core/fx";
import { QUESTION_MS } from "@/lib/game/vm-rules";
import Bola from "@/components/ui/Bola";

/** Reintenta si se corta la conexión. El servidor ignora la segunda vez la misma respuesta, así que es seguro. */
async function retry<T>(fn: () => Promise<T>, tries = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const offline = e instanceof TypeError || /fetch|network|conexi/i.test((e as Error)?.message ?? "");
      if (!offline || i >= tries) throw e;
      await new Promise((r) => setTimeout(r, 700 * i));
    }
  }
}

type Q = { idx: number; total: number; question: string; options: string[]; msLeft: number; limit: number; score: number; cuts: number; removed: number[]; bonus: number; lesson: { title: string; done: boolean } | null };
type Fb = { choice: number | null; right: number; correct: boolean; points: number; late: boolean };

/**
 * Responder las preguntas de un ataque (o de una defensa), de una en una y con 20 segundos cada una.
 * La hora la apunta el servidor: aquí solo se enseña la cuenta atrás.
 */
export default function VmRun({ attackId, side, title, subtitle, resumed }: { attackId: string; side: "a" | "d"; title: string; subtitle: string; resumed: boolean }) {
  const router = useRouter();
  const [started, setStarted] = useState(resumed);
  const [q, setQ] = useState<Q | null>(null);
  const [fb, setFb] = useState<Fb | null>(null);
  const [left, setLeft] = useState(QUESTION_MS);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [hint, setHint] = useState("");
  const deadline = useRef(0);
  const sent = useRef(false);
  // La respuesta tocada se marca al momento, sin esperar al servidor (en el móvil tarda medio segundo)
  const [picked, setPicked] = useState<number | null>(null);
  const next = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Al salir de la pantalla, no se sigue pidiendo la siguiente pregunta
  useEffect(
    () => () => {
      if (next.current) clearTimeout(next.current);
    },
    [],
  );

  async function load() {
    try {
      const s = await retry(() => vmStep(attackId, side));
      if (s.done) {
        sounds.done();
        router.refresh();
        return;
      }
      setFb(null);
      setHint("");
      sent.current = false;
      deadline.current = performance.now() + s.msLeft;
      setLeft(s.msLeft);
      setQ(s);
      setPicked(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Si ya la había empezado, sigue donde estaba
  useEffect(() => {
    if (!resumed) return;
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Con el móvil girado (pantalla baja), la pregunta se pone arriba del todo: si no, quedaba debajo de la cabecera
  // y el reloj corría sin verla (simulación «mayores», 17-12-2026). En el ordenador no se mueve nada.
  const box = useRef<HTMLDivElement>(null);
  const qIdx = q?.idx ?? -1;
  useEffect(() => {
    if (qIdx < 0) return;
    const fit = () => {
      if (window.innerHeight > 500 || !window.matchMedia("(pointer: coarse)").matches) return;
      box.current?.scrollIntoView({ block: "start" });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [qIdx]);

  // Cuenta atrás (solo para enseñar: el servidor manda)
  useEffect(() => {
    if (!q || fb) return;
    const t = setInterval(() => {
      const l = Math.max(0, deadline.current - performance.now());
      setLeft(l);
      if (l <= 0) {
        clearInterval(t);
        void answer(-1);
      }
    }, 100);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, fb]);

  async function answer(choice: number) {
    if (!q || sent.current) return;
    sent.current = true;
    if (choice >= 0) setPicked(choice);
    haptic(10);
    try {
      const r = await retry(() => vmAnswer(attackId, side, q.idx, choice));
      setFb({ choice: choice >= 0 ? choice : null, right: r.right, correct: r.correct, points: r.points, late: r.late || choice < 0 });
      if (r.correct) sounds.correct();
      else sounds.wrong();
      next.current = setTimeout(() => void load(), 1400);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  /** Descarte: quita una respuesta mala. */
  async function cut() {
    if (!q || fb || sent.current || q.cuts <= 0) return;
    try {
      const r = await vmCut(attackId, side, q.idx);
      sounds.pop();
      setQ((cur) => (cur && cur.idx === q.idx ? { ...cur, removed: r.removed, cuts: r.cuts } : cur));
    } catch (e) {
      setHint((e as Error).message);
    }
  }

  if (error)
    return (
      <div className="mx-auto max-w-[560px] py-16 text-center max-sm:py-6">
        <p className="text-[18px] text-white/80">{error}</p>
        <p className="mt-2 text-[15px] text-white/50">No se pierde nada: lo que ya has respondido está guardado.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3 max-sm:flex-col">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setBusy(true);
              setStarted(true);
              void load();
            }}
            className="rounded-full vm-white px-6 py-3 font-semibold max-sm:min-h-12 max-sm:text-[17px]"
          >
            Volver a intentarlo
          </button>
          <button type="button" onClick={() => router.push("/juego")} className="rounded-full bg-white/10 px-6 py-3 font-semibold max-sm:min-h-12 max-sm:bg-transparent max-sm:text-[16px] max-sm:font-normal max-sm:text-white/70 hover:bg-white/20">
            Volver al mapa
          </button>
        </div>
      </div>
    );

  if (!started)
    return (
      <div className="cr-rise mx-auto max-w-[620px] py-14 text-center max-sm:py-5">
        <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45 max-sm:!text-[16px] max-sm:normal-case max-sm:tracking-normal max-sm:text-white/60">{subtitle}</p>
        <h1 className="max-sm:mt-1 max-sm:!text-[28px] max-sm:!font-medium mt-3 text-[44px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[56px]">{title}</h1>
        <p className="mx-auto mt-5 max-w-[440px] text-[17px] leading-relaxed text-white/65 max-sm:mt-4 max-sm:text-white/85">
          <span className="sm:hidden">Tienes 20 segundos por pregunta.</span>
          <span className="max-sm:hidden">
          Preguntas de los cursos, de una en una. Tienes 20 segundos para cada una: cuanto antes aciertes, más puntos.
          </span>
        </p>
        <button
          type="button"
          onClick={() => {
            sounds.pop();
            setStarted(true);
            void load();
          }}
          className="max-sm:mt-6 max-sm:min-h-[52px] max-sm:w-full max-sm:!text-[17px] mt-10 rounded-full vm-white px-10 py-4 text-[17px] font-semibold transition hover:scale-[1.03] hover:shadow-[0_0_40px_rgba(255,255,255,.35)]"
        >
          Empezar
        </button>
      </div>
    );

  if (!q) return <p className="py-24 text-center text-white/50">{busy ? "Cargando…" : ""}</p>;

  const pct = (left / q.limit) * 100;
  const extra = Math.round((q.limit - QUESTION_MS) / 1000);
  // En el móvil, la pregunta y las 4 respuestas caben sin bajar: con mucho texto o una pantalla baja, la letra es algo menor
  const letras = q.question.length + q.options.reduce((n, o) => n + o.length, 0);
  const tam =
    letras > 215
      ? { q: "max-sm:!text-[19px] max-sm:[@media(min-height:640px)]:!text-[23px]", o: "max-sm:!text-[17px] max-sm:min-h-[48px] max-sm:[@media(min-height:640px)]:!text-[19px] max-sm:[@media(min-height:640px)]:min-h-[60px]" }
      : letras > 150
        ? { q: "max-sm:!text-[20px] max-sm:[@media(min-height:640px)]:!text-[25px]", o: "max-sm:!text-[18px] max-sm:min-h-[54px] max-sm:[@media(min-height:640px)]:!text-[20px] max-sm:[@media(min-height:640px)]:min-h-[64px]" }
        : { q: "max-sm:!text-[21px] max-sm:[@media(min-height:640px)]:!text-[26px]", o: "max-sm:!text-[18px] max-sm:min-h-[50px] max-sm:[@media(min-height:640px)]:!text-[21px] max-sm:[@media(min-height:640px)]:min-h-[68px]" };
  const dicho = fb ? (fb.correct ? `¡Bien! +${fb.points}` : fb.late && fb.choice === null ? "Se acabó el tiempo" : "Esa no era") : "";
  return (
    // Móvil girado (pantalla baja y táctil): todo más junto para que la pregunta y las cuatro respuestas quepan sin bajar
    <div ref={box} className="mx-auto max-w-[760px] scroll-mt-2 sm:py-6 [@media(max-height:500px)_and_(pointer:coarse)]:!py-2">
      <div className="flex items-center justify-between text-[14px] text-white/50 max-sm:text-white/80">
        <span className="flex gap-1.5">
          {Array.from({ length: q.total }, (_, i) => (
            <span key={i} className={`h-1.5 w-8 max-sm:w-6 rounded-full ${i < q.idx ? "bg-white/70" : i === q.idx ? "bg-white/95" : "bg-white/15"}`} />
          ))}
        </span>
        <span className="tabular-nums max-sm:font-semibold">
          {dicho && <span className={`sm:hidden ${fb?.correct ? "text-[#4ade80]" : "text-[#ff8a80]"}`}>{dicho}</span>}
          <span className={dicho ? "max-sm:hidden" : ""}>{q.score + (fb?.points ?? 0)} puntos</span>
        </span>
      </div>
      <div className="mt-3 h-1 max-sm:mt-2 max-sm:h-2 sm:mt-6 [@media(max-height:500px)_and_(pointer:coarse)]:!mt-3 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full rounded-full transition-[width] duration-100 ${pct < 25 ? "bg-[#ff453a]" : "bg-white/95"}`} style={{ width: `${fb ? 0 : pct}%` }} />
      </div>
      {(q.cuts > 0 || q.removed.length > 0 || extra > 0 || q.bonus > 0) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 max-sm:mt-2 max-sm:gap-1.5 sm:mt-5 text-[14px]">
          {extra > 0 && <span className="rounded-full bg-[#bf5af2]/20 px-3 py-1.5 font-semibold text-[#e2b8ff] ring-1 ring-[#bf5af2]/40">Reloj: +{extra} s</span>}
          {q.bonus > 0 && (
            <span className="rounded-full bg-[#ff9f0a]/20 px-3 py-1.5 font-semibold text-[#ffd08a] ring-1 ring-[#ff9f0a]/40"><Bola name="o-racha" size={18} className="-my-1 mr-1 align-middle" /><span className="max-sm:hidden">Remate: esta vale</span><span className="sm:hidden">Vale</span> {q.bonus === 1 ? "doble" : "triple"}</span>
          )}
          {(q.cuts > 0 || q.removed.length > 0) && (
            <button
              type="button"
              disabled={!!fb || q.cuts <= 0 || q.removed.length >= q.options.length - 2}
              onClick={cut}
              className="max-sm:min-h-12 max-sm:px-4 rounded-full bg-white/10 px-3 py-1.5 font-semibold ring-1 ring-white/20 transition hover:bg-white/20 disabled:opacity-40"
            >
              Quitar una mala{q.cuts > 0 && <span className="max-sm:hidden">{` (te ${q.cuts === 1 ? "queda 1" : `quedan ${q.cuts}`})`}</span>}
            </button>
          )}
          {hint && <span className="text-white/60">{hint}</span>}
        </div>
      )}
      {q.lesson && (
        <p className="mt-3 text-[13px] text-white/60 max-sm:hidden sm:mt-6 [@media(max-height:500px)_and_(pointer:coarse)]:!hidden">
          {q.lesson.done ? "De tu lección" : "De una lección que aún no has hecho"} · {q.lesson.title}
        </p>
      )}
      <h2 key={q.idx} className={`cr-rise mt-2 ${tam.q} max-sm:mt-3 max-sm:!leading-[1.2] text-[26px] sm:mt-3 sm:min-h-[96px] font-semibold leading-tight tracking-[-0.02em] sm:text-[34px] [@media(max-height:500px)_and_(pointer:coarse)]:!min-h-0 [@media(max-height:500px)_and_(pointer:coarse)]:!text-[24px]`}>
        {q.question}
      </h2>
      <div className="mt-4 grid gap-2.5 max-sm:mt-3 max-sm:gap-2 sm:mt-8 sm:grid-cols-2 sm:gap-3 [@media(max-height:500px)_and_(pointer:coarse)]:!mt-3 [@media(max-height:500px)_and_(pointer:coarse)]:!gap-2">
        {q.options.map((o, i) => {
          const isRight = fb && i === fb.right;
          const isWrong = fb && fb.choice === i && !fb.correct;
          const gone = q.removed.includes(i) && !isRight;
          return (
            <button
              key={i}
              type="button"
              disabled={!!fb || gone || picked !== null}
              onClick={() => answer(i)}
              className={`min-h-[60px] ${tam.o} rounded-[18px] px-4 py-3 max-sm:py-1.5 max-sm:leading-[1.25] max-sm:ring-white/25 sm:min-h-[72px] sm:rounded-[20px] sm:px-5 sm:py-4 [@media(max-height:500px)_and_(pointer:coarse)]:!min-h-[52px] [@media(max-height:500px)_and_(pointer:coarse)]:!py-2 text-left text-[17px] font-medium ring-1 transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
                isRight
                  ? "bg-[#30d158] text-black ring-[#30d158]"
                  : isWrong
                    ? "bg-[#ff453a] text-white ring-[#ff453a]"
                    : !fb && picked === i
                      ? "bg-white text-black ring-white"
                      : fb || gone || picked !== null
                      ? `bg-white/[.04] text-white/40 ring-white/5 ${gone ? "line-through opacity-40" : ""}`
                      : "bg-white/[.07] ring-white/10 hover:scale-[1.015] hover:bg-white/[.12] hover:ring-white/60 hover:shadow-[0_0_30px_-6px_rgba(255,255,255,.35)]"
              }`}
            >
              {o}
            </button>
          );
        })}
      </div>
      <p className="mt-4 h-6 sm:mt-6 [@media(max-height:500px)_and_(pointer:coarse)]:!mt-1 text-center text-[16px] text-white/70 max-sm:hidden">
        {dicho}
      </p>
    </div>
  );
}
