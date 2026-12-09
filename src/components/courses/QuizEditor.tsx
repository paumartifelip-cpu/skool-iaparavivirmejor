"use client";

import { QUIZ_PASS, XP_PASS, XP_PERFECT } from "@/lib/rewards/earn-rules";
import { useState, useTransition } from "react";
import { saveQuiz } from "@/lib/core/client-actions";
import type { QuizQuestion } from "@/lib/courses/quiz";
import { inputCls } from "@/components/ui/Modal";

type Draft = { question: string; options: string[]; correct: number; explanation: string };

const empty = (): Draft => ({ question: "", options: ["", ""], correct: 0, explanation: "" });

/** Editor del test de una lección (solo admin). */
export default function QuizEditor({ lessonId, initial }: { lessonId: string; initial: QuizQuestion[] }) {
  const [qs, setQs] = useState<Draft[]>(initial.map(({ question, options, correct, explanation }) => ({ question, options, correct, explanation })));
  const [open, setOpen] = useState(initial.length > 0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();

  const set = (i: number, patch: Partial<Draft>) => {
    setDirty(true);
    setMsg(null);
    setQs((all) => all.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  };
  const save = () =>
    start(async () => {
      try {
        await saveQuiz(lessonId, qs);
        setDirty(false);
        setMsg({ ok: true, text: qs.length ? "Test guardado ✓" : "Test eliminado" });
      } catch (e) {
        setMsg({ ok: false, text: (e as Error).message });
      }
    });

  if (!open) {
    return (
      <button
        onClick={() => {
          setOpen(true);
          if (!qs.length) setQs([empty()]);
        }}
        className="mt-8 w-full rounded-xl border-2 border-dashed border-line py-5 text-[15px] font-medium text-mute hover:border-[#0071e3] hover:text-[#0071e3]"
      >
        ＋ Añadir un test a esta lección (los alumnos ganan monedas al aprobarlo)
      </button>
    );
  }

  return (
    <section className="mt-8 rounded-xl border border-line bg-[#fafafc] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-bold">🧠 Test de la lección</h3>
        <span className="text-[13px] text-mute">Aprobar ({Math.round(QUIZ_PASS * 100)} %) = +{XP_PASS} monedas · Pleno = +{XP_PASS + XP_PERFECT} monedas</span>
      </div>
      <div className="space-y-4">
        {qs.map((q, i) => (
          <div key={i} className="rounded-lg border border-line bg-white p-4">
            <div className="flex items-start gap-2">
              <span className="mt-2.5 text-sm font-bold text-mute">{i + 1}.</span>
              <input value={q.question} onChange={(e) => set(i, { question: e.target.value })} placeholder="Escribe la pregunta" maxLength={500} className={`${inputCls} font-medium`} />
              <div className="flex shrink-0 flex-col">
                <button type="button" disabled={i === 0} onClick={() => (setDirty(true), setQs((a) => { const b = [...a]; [b[i - 1], b[i]] = [b[i], b[i - 1]]; return b; }))} className="px-1 text-xs text-mute hover:text-ink disabled:opacity-30" aria-label="Subir">▲</button>
                <button type="button" disabled={i === qs.length - 1} onClick={() => (setDirty(true), setQs((a) => { const b = [...a]; [b[i + 1], b[i]] = [b[i], b[i + 1]]; return b; }))} className="px-1 text-xs text-mute hover:text-ink disabled:opacity-30" aria-label="Bajar">▼</button>
              </div>
              <button type="button" onClick={() => (setDirty(true), setQs((a) => a.filter((_, j) => j !== i)))} className="px-2 pt-2 text-lg text-mute hover:text-badge" aria-label="Quitar pregunta">
                ×
              </button>
            </div>
            <div className="mt-3 space-y-2 pl-5">
              {q.options.map((o, k) => (
                <div key={k} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => set(i, { correct: k })}
                    title="Marcar como correcta"
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-sm font-bold ${q.correct === k ? "border-[#16a34a] bg-[#16a34a] text-white" : "border-line text-transparent hover:border-[#16a34a]"}`}
                  >
                    ✓
                  </button>
                  <input
                    value={o}
                    onChange={(e) => set(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })}
                    placeholder={`Respuesta ${String.fromCharCode(65 + k)}`}
                    maxLength={200}
                    className={inputCls}
                  />
                  {q.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => set(i, { options: q.options.filter((_, j) => j !== k), correct: q.correct === k ? 0 : q.correct > k ? q.correct - 1 : q.correct })}
                      className="px-1 text-mute hover:text-badge"
                      aria-label="Quitar respuesta"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
              {q.options.length < 4 && (
                <button type="button" onClick={() => set(i, { options: [...q.options, ""] })} className="text-sm text-[#0071e3]">
                  + Respuesta
                </button>
              )}
              <input
                value={q.explanation}
                onChange={(e) => set(i, { explanation: e.target.value })}
                placeholder="Explicación que verán al responder (opcional)"
                maxLength={1000}
                className={`${inputCls} text-sm`}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => (setDirty(true), setQs((a) => [...a, empty()]))} className="rounded-full border border-line bg-white px-4 py-2 text-[15px] hover:bg-page">
          + Pregunta
        </button>
        <button type="button" onClick={save} disabled={pending || !dirty} className="rounded-full bg-ink text-white px-5 py-2 text-[15px] font-semibold hover:bg-ink/85 disabled:opacity-50">
          {pending ? "Guardando…" : "Guardar test"}
        </button>
        {dirty && !msg && <span className="text-[13px] text-mute">Cambios sin guardar</span>}
        {msg && <span className={`text-[14px] ${msg.ok ? "text-[#16a34a]" : "text-badge"}`}>{msg.text}</span>}
      </div>
    </section>
  );
}
