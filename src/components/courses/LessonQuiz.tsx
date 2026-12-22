"use client";

import { QUIZ_PASS, XP_PASS, XP_PERFECT } from "@/lib/rewards/earn-rules";
import Coin from "@/components/rewards/coins/Coin";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { checkAnswer, completeLesson, submitQuiz } from "@/lib/core/client-actions";
import type { UnlockResult } from "@/lib/courses/actions";
import UnlockCelebration from "@/components/layout/UnlockCelebration";
import { celebrateGolden } from "@/components/courses/CompleteButton";
import IntentLink from "@/components/ui/IntentLink";
import type { PublicQuestion, QuizResult } from "@/lib/courses/quiz";
import { burst, fireworks, haptic, sounds } from "@/lib/core/fx";
import { shieldTaps } from "@/lib/core/tap-shield";
import Bola from "@/components/ui/Bola";

type Feedback = { correct: boolean; choice: number; correctIndex: number | null; explanation: string };
type Final = {
  score: number;
  total: number;
  passed: boolean;
  perfect: boolean;
  gained: number;
};

const COLORS = [
  "#f2b524",
  "#469c63",
  "#0071e3",
  "#9b3cf0",
  "#ff4d6d",
  "#ffd166",
];

export default function LessonQuiz({
  lessonId,
  questions,
  previous,
  done = false,
  waitMs = 0,
  nextHref,
  study = false,
  resume,
}: {
  /** Modo Master: solo estudio, sin monedas ni cromos. */
  study?: boolean;
  /** Lo que ya había contestado en este intento (recargó a media prueba): se sigue por donde iba. */
  resume?: Record<string, boolean>;
  /** Móvil: al aprobar, el botón grande lleva a la clase siguiente. */
  nextHref?: string;
  lessonId: string;
  questions: PublicQuestion[];
  previous: QuizResult | null;
  /** Si la lección ya está completada. */
  done?: boolean;
  /** Tras suspender hay que esperar un poco para repetir: lo que falta (ms) al cargar la página. */
  waitMs?: number;
}) {
  const [until, setUntil] = useState(() => (waitMs > 0 ? Date.now() + waitMs : 0));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  const left = until ? Math.max(0, until - now) : 0;
  const secs = Math.ceil(left / 1000);
  const leftLabel = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  const [unlocked, setUnlocked] = useState<UnlockResult>(null);
  const [certificate, setCertificate] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [justDone, setJustDone] = useState(false);
  // Error al corregir (sin conexión, demasiadas respuestas…): se avisa dentro del test y se puede reintentar
  const [err, setErr] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [final, setFinal] = useState<Final | null>(null);
  const [pending, start] = useTransition();
  const q = questions[i];
  const need = Math.ceil(QUIZ_PASS * questions.length - 1e-9);
  // Aciertos de este intento. Al llegar a los que hacen falta se dice en el momento y se puede terminar ya.
  const [hits, setHits] = useState(0);
  const passedAlready = hits >= need && i < questions.length - 1;
  // Al llegar justo a los necesarios sin ningún fallo aún puede hacer pleno; con algún fallo ya no
  const canPerfect = hits === i + 1;
  const pendingCount = resume ? questions.filter((x) => x.id in resume).length : 0;
  const [resumed, setResumed] = useState(false);
  const canResume = !resumed && pendingCount > 0;
  const top = useRef<HTMLElement>(null);
  // Al empezar, al pasar de pregunta y al ver la nota: que la pregunta quede a la vista (si no, se queda abajo)
  useEffect(() => {
    const el = top.current;
    if (!started || !el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 70 || r.top > window.innerHeight * 0.4) window.scrollTo({ top: window.scrollY + r.top - 84, behavior: "smooth" });
  }, [started, i, final]);

  function choose(k: number, el?: HTMLElement) {
    if (feedback || pending) return;
    setErr(null);
    setAnswers((a) => ({ ...a, [q.id]: k }));
    start(async () => {
      try {
        const f = await checkAnswer(q.id, k);
        // Si ya la había contestado en este intento (p. ej. tras recargar), vale la que eligió entonces
        setAnswers((a) => ({ ...a, [q.id]: f.choice }));
        setFeedback(f);
        if (f.correct) {
          setHits((n) => n + 1);
          sounds.correct();
          haptic(12);
          if (el)
            burst(el, {
              colors: ["#34c759", "#30d158", "#ffd60a"],
              count: 12,
              spread: 50,
            });
        } else {
          sounds.wrong();
          haptic([30, 40, 30]);
          el?.animate(
            [
              { transform: "translateX(0)" },
              { transform: "translateX(-6px)" },
              { transform: "translateX(6px)" },
              { transform: "translateX(0)" },
            ],
            { duration: 260 },
          );
        }
      } catch (e) {
        setErr((e as Error).message);
      }
    });
  }

  function next() {
    setErr(null);
    if (i < questions.length - 1) {
      // Con un doble toque en «Siguiente», el segundo contestaba sin querer la pregunta nueva
      shieldTaps();
      setFeedback(null);
      return setI(i + 1);
    }
    finish();
  }

  function finish() {
    setErr(null);
    // En la última, la respuesta se queda a la vista hasta tener la nota: si falla el envío, se puede reintentar
    start(async () => {
      try {
        const f = await submitQuiz(lessonId);
        setFinal(f);
        if (f.retryMs) {
          setUntil(Date.now() + f.retryMs);
          setNow(Date.now());
        }
        if (f.perfect) {
          sounds.fanfare();
          fireworks(4);
        } else if (f.passed) sounds.done();
        // Aprobar el test es lo que completa la lección (y, si era la última del curso, da su personaje)
        if (f.passed && !done) {
          try {
            const r = await completeLesson(lessonId);
            setJustDone(true);
            if (study) return void (r.unlock && setCertificate(r.unlock.unlockedId));
            if (r.golden) celebrateGolden(r.golden, setNote);
            if (r.unlock) setUnlocked(r.unlock);
            else if (r.reward) {
              sounds.coins();
              setNote(`¡Curso terminado! +${r.reward.packs} ${r.reward.packs === 1 ? "sobre" : "sobres"} para el juego${r.reward.coins ? ` y +${r.reward.coins} monedas` : ""}`);
              setTimeout(() => setNote(null), 5000);
            }
          } catch (e) {
            setCompleteError((e as Error).message);
          }
        }
      } catch (e) {
        setErr((e as Error).message);
      }
    });
  }

  function restart() {
    shieldTaps();
    setI(0);
    setHits(0);
    setAnswers({});
    setFeedback(null);
    setFinal(null);
    setErr(null);
    setStarted(true);
    // Recargó a media prueba: sigue por la primera sin contestar, con sus aciertos ya contados
    if (canResume && resume) {
      setResumed(true);
      setHits(questions.filter((x) => resume[x.id]).length);
      const at = questions.findIndex((x) => !(x.id in resume));
      setI(at < 0 ? questions.length - 1 : at);
      if (at < 0) finish(); // ya las había contestado todas: solo faltaba la nota
    }
  }

  const box =
    "mt-10 rounded-2xl border border-line bg-gradient-to-br from-[#f7f5ff] to-[#fff8e8] p-6 max-sm:mt-6 max-sm:-mx-2 max-sm:p-4";

  if (!started) {
    const best = previous ? `${previous.best_score}/${previous.total}` : null;
    return (
      <section ref={top} id="test" className={`${box} scroll-mt-24`}>
        <div className="flex flex-wrap items-center gap-4">
          <Bola name="cursos" size={48} className="max-sm:hidden" />
          <div className="min-w-0 flex-1 max-sm:basis-full">
            <h3 className="text-[22px] font-bold sm:hidden">Haz el test</h3>
            <p className="text-[16px] leading-snug text-ink-2 sm:hidden">
              {questions.length} {questions.length === 1 ? "pregunta" : "preguntas"}. Con {Math.ceil(QUIZ_PASS * questions.length - 1e-9)} bien, lección completada.
              {best && ` Tu mejor nota: ${best}.`}
            </p>
            <h3 className="text-lg font-bold max-sm:hidden">
              {done ? "Test de la lección" : "Test para completar la lección"}
            </h3>
            <p className="text-[14px] text-ink-2 max-sm:hidden">
              {questions.length}{" "}
              {questions.length === 1 ? "pregunta" : "preguntas"} · Acierta{" "}
              {Math.ceil(QUIZ_PASS * questions.length - 1e-9)} y la lección queda completada
              {!study && (
                <>
                  {" "}
                  · +{XP_PASS} <Coin /> · Pleno +{XP_PASS + XP_PERFECT} <Coin />
                </>
              )}
              {best && (
                <span className="ml-1 font-medium">
                  · Tu mejor nota: {best}
                  {previous!.best_score === previous!.total && <Bola name="objetivos" size={20} className="-my-1 ml-1 align-middle" />}
                </span>
              )}
            </p>
          </div>
          <button
            onClick={restart}
            disabled={left > 0}
            className="rounded-full bg-[#ff6a1a] px-5 py-2.5 text-[15px] font-bold text-white hover:brightness-110 disabled:opacity-50 max-sm:min-h-[50px] max-sm:w-full max-sm:rounded-full max-sm:text-[18px]"
          >
            {left > 0 ? `Repítelo en ${leftLabel}` : canResume ? `Seguir el test (${pendingCount} de ${questions.length})` : previous ? "Repetir test" : "Empezar test"}
          </button>
        </div>
      </section>
    );
  }

  if (final) {
    const pct = Math.round((final.score / final.total) * 100);
    return (
      <section
        ref={top}
        id="test"
        className={`${box} relative scroll-mt-24 overflow-hidden text-center`}
      >
        {final.perfect && (
          <div className="pointer-events-none absolute inset-0">
            {Array.from({ length: 36 }, (_, k) => (
              <span
                key={k}
                className="confetti absolute top-[-20px] block h-3 w-2 rounded-sm"
                style={{
                  left: `${(k * 29) % 100}%`,
                  background: COLORS[k % 6],
                  animationDelay: `${(k % 9) * 0.07}s`,
                  animationDuration: `${1.8 + (k % 4) * 0.3}s`,
                }}
              />
            ))}
          </div>
        )}
        <div className="badge-pop text-6xl">
          <Bola name={final.perfect ? "objetivos" : final.passed ? "logros" : "cursos"} size={72} className="mx-auto block" />
        </div>
        <div className="mt-3 text-3xl font-bold">
          {final.score}/{final.total}{" "}
          <span className="text-lg font-medium text-mute">({pct} %)</span>
        </div>
        <p className="mt-1 text-[15px] text-ink-2">
          {final.perfect
            ? "¡Pleno! Lo dominas."
            : final.passed
              ? "¡Aprobado! Muy bien."
              : `Casi… necesitas ${Math.ceil(QUIZ_PASS * final.total - 1e-9)} de ${final.total}. Repasa la lección y vuelve a intentarlo.`}
        </p>
        {justDone && (
          <p className="mt-2 font-semibold text-[#166534]">✓ Lección completada</p>
        )}
        {completeError && <p className="mt-2 text-[14px] font-medium text-[#9a2b1f]">{completeError}</p>}
        {certificate && (
          <Link href={`/certificado/${certificate}`} className="mx-auto mt-3 block w-fit rounded-full bg-ink px-5 py-3 text-[16px] font-semibold text-white">
            Curso terminado · Ver mi certificado
          </Link>
        )}
        {!study && final.gained > 0 && (
          <div className="mx-auto mt-3 w-fit rounded-full bg-[#e8f1fc] px-4 py-1.5 font-bold text-[#8a5a00]">
            +{final.gained} <Coin />
          </div>
        )}
        {!final.passed && left > 0 && (
          <p className="mt-3 text-[14px] text-ink-2">Podrás repetirlo en {leftLabel}.</p>
        )}
        {final.passed && nextHref && (
          <IntentLink href={nextHref} className="mt-5 grid min-h-14 place-items-center rounded-full bg-[#ff6a1a] px-5 text-[18px] font-semibold text-white sm:hidden">
            Siguiente clase ›
          </IntentLink>
        )}
        <button
          onClick={restart}
          disabled={left > 0}
          className="mt-5 max-sm:mt-3 max-sm:min-h-[50px] max-sm:w-full rounded-full border border-line bg-white px-5 py-2.5 text-[15px] hover:bg-page disabled:opacity-50"
        >
          {left > 0 ? `Repetir en ${leftLabel}` : "Repetir"}
        </button>
        {note && (
          <p role="status" className="toast-in fixed bottom-24 left-1/2 max-sm:w-max max-sm:max-w-[calc(100vw-32px)] z-50 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#f7d774] via-[#ffe9a8] to-[#e8b730] px-5 py-2.5 text-sm font-semibold text-[#5a3d00] shadow-lg md:bottom-6">
            {note}
          </p>
        )}
        {unlocked && <UnlockCelebration result={unlocked} onClose={() => setUnlocked(null)} />}
      </section>
    );
  }

  return (
    <section ref={top} id="test" data-test-en-curso className={`${box} scroll-mt-24 ${feedback || err ? "max-sm:mb-40" : ""}`}>
      <div className="mb-4 max-sm:mb-2.5 flex items-center gap-1.5">
        {questions.map((x, k) => (
          <span
            key={x.id}
            className={`h-1.5 flex-1 rounded-full ${k < i ? "bg-[#ff6a1a]" : k === i ? "bg-[#ff6a1a]/50" : "bg-[#e3e0f5]"}`}
          />
        ))}
      </div>
      <div className="text-[13px] font-bold uppercase tracking-wide text-mute max-sm:normal-case max-sm:tracking-normal">
        Pregunta {i + 1} de {questions.length}
        {hits > 0 && ` · ${hits} ${hits === 1 ? "acierto" : "aciertos"}`}
      </div>
      <h3 className="mt-1 max-sm:mt-0.5 text-xl max-sm:text-[20px] max-sm:leading-[1.25] font-bold leading-snug">{q.question}</h3>
      <div className="mt-4 max-sm:mt-3 grid max-sm:gap-2 gap-2.5">
        {q.options.map((o, k) => {
          const picked = answers[q.id] === k;
          // Si falla no se dice cuál era la buena (si no, se aprobaría repitiendo sin estudiar)
          const state = !feedback
            ? ""
            : k === feedback.correctIndex
              ? "right"
              : picked
                ? "wrong"
                : "dim";
          return (
            <button
              key={k}
              onClick={(e) => choose(k, e.currentTarget)}
              disabled={!!feedback}
              className={`flex items-center gap-3 rounded-xl border-2 bg-white px-4 py-3 max-sm:min-h-[50px] max-sm:px-3 max-sm:py-2 max-sm:leading-snug text-left text-[15px] transition ${
                state === "right"
                  ? "border-[#16a34a] bg-[#effaf2]"
                  : state === "wrong"
                    ? "shake border-badge bg-[#fdf0ee]"
                    : state === "dim"
                      ? "border-line opacity-60"
                      : picked
                        ? "border-[#ff6a1a]"
                        : "border-line hover:border-[#ff6a1a] hover:shadow-sm"
              }`}
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-page text-sm font-bold">
                {state === "right"
                  ? "✓"
                  : state === "wrong"
                    ? "✗"
                    : String.fromCharCode(65 + k)}
              </span>
              {o}
            </button>
          );
        })}
      </div>
      {/* Móvil: al responder, el resultado y «Siguiente» se quedan fijos encima de la barra de abajo */}
      <div className={feedback || err ? "max-sm:fixed max-sm:inset-x-0 max-sm:bottom-[calc(env(safe-area-inset-bottom)+57px)] max-sm:z-20 max-sm:border-t max-sm:border-black/10 max-sm:bg-white max-sm:px-4 max-sm:py-2.5" : "max-sm:hidden"}>
      {feedback && (
        <div
          className={`mt-4 max-sm:mt-0 max-sm:max-h-[26dvh] max-sm:overflow-y-auto max-sm:py-2 max-sm:leading-snug rounded-xl px-4 py-3 text-[15px] ${feedback.correct ? "bg-[#effaf2] text-[#166534]" : "bg-[#fdf0ee] text-[#9a2b1f]"}`}
        >
          <b>{feedback.correct ? "¡Correcto!" : "No es esa"}</b>
          {!feedback.correct && <span className="ml-1">Sigue: al final verás tu nota.</span>}
          {feedback.explanation && (
            <span className="ml-1">{feedback.explanation}</span>
          )}
        </div>
      )}
      {err && <p role="alert" className="mt-4 max-sm:mt-0 rounded-xl bg-[#fdf0ee] px-4 py-3 text-[15px] text-[#9a2b1f]">{err} Vuelve a intentarlo.</p>}
      {feedback && passedAlready && (
        <p role="status" className="mt-3 max-sm:mt-2 text-[16px] font-semibold text-[#166534]">
          ¡Aprobado! Ya tienes {hits} aciertos. Termina aquí o {canPerfect ? "sigue a por el pleno" : "contesta las que quedan"}.
        </p>
      )}
      <div className="mt-5 max-sm:mt-2 flex justify-end gap-2.5">
        {feedback && passedAlready && (
          <button
            onClick={finish}
            disabled={pending}
            className="rounded-full bg-[#ff6a1a] px-5 py-2.5 text-[15px] font-bold text-white hover:brightness-110 disabled:opacity-40 max-sm:min-h-[50px] max-sm:flex-1 max-sm:text-[18px]"
          >
            {pending ? "Corrigiendo…" : "Terminar"}
          </button>
        )}
        <button
          onClick={next}
          disabled={!feedback || pending}
          className={`rounded-full px-5 py-2.5 text-[15px] font-bold disabled:opacity-40 max-sm:min-h-[50px] max-sm:text-[18px] ${
            feedback && passedAlready ? "border border-line bg-white text-ink hover:bg-page max-sm:flex-1" : "bg-[#ff6a1a] text-white hover:brightness-110 max-sm:w-full"
          }`}
        >
          {i < questions.length - 1
            ? "Siguiente ›"
            : pending
              ? "Corrigiendo…"
              : "Ver resultado"}
        </button>
      </div>
      </div>
    </section>
  );
}
