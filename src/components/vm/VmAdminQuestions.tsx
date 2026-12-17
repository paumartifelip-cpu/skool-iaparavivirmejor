"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { vmEditQuestion, vmReviewMany, vmReviewQuestion } from "@/lib/core/client-actions";

type Q = { id: string; question: string; options: string[]; correct: number; explanation: string; lesson: string; course: string; status: string };

const INK = "#14161f";
const INK2 = "#4a5163";
const field = "w-full rounded-xl bg-[#eef4fb] px-3 py-2.5 text-[16px] text-[#14161f] ring-1 ring-black/10 focus:outline-none focus:ring-2 focus:ring-[#14161f]";

/** Revisar las preguntas del juego (panel en claro): aprobar las buenas, rechazar o corregir las demás. */
export default function VmAdminQuestions({ items }: { items: Q[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [edit, setEdit] = useState<Q | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      try {
        await fn();
        setEdit(null);
        router.refresh();
      } catch (e) {
        setMsg((e as Error).message);
      }
    });
  const pendingIds = items.filter((q) => q.status === "pendiente").map((q) => q.id);
  return (
    <div className="space-y-4">
      {pendingIds.length > 0 && (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => vmReviewMany(pendingIds, "aprobada"))}
          className="w-full rounded-full px-5 py-3.5 text-[17px] font-bold text-white disabled:opacity-60 sm:w-auto"
          style={{ background: "#1f6fe5" }}
        >
          ✓ Aprobar las {pendingIds.length} de esta página
        </button>
      )}
      {msg && (
        <p className="rounded-2xl bg-white px-4 py-3 text-[16px] font-semibold ring-2 ring-[#c62828]" style={{ color: "#b3261e" }}>
          {msg}
        </p>
      )}
      {items.map((q) =>
        edit?.id === q.id ? (
          <div key={q.id} className="space-y-2.5 rounded-[24px] bg-white p-4 ring-2 ring-[#14161f] sm:p-5" style={{ color: INK }}>
            <p className="text-[15px] font-semibold" style={{ color: INK2 }}>
              Corregir la pregunta · marca la respuesta correcta
            </p>
            <textarea value={edit.question} onChange={(e) => setEdit({ ...edit, question: e.target.value })} className={field} rows={2} aria-label="Pregunta" />
            {edit.options.map((o, i) => (
              <label key={i} className="flex items-center gap-2.5">
                <input type="radio" checked={edit.correct === i} onChange={() => setEdit({ ...edit, correct: i })} className="h-5 w-5 accent-[#14161f]" aria-label={`Correcta: opción ${"ABCD"[i]}`} />
                <input value={o} onChange={(e) => setEdit({ ...edit, options: edit.options.map((x, k) => (k === i ? e.target.value : x)) })} className={field} aria-label={`Opción ${"ABCD"[i]}`} />
              </label>
            ))}
            <input value={edit.explanation} onChange={(e) => setEdit({ ...edit, explanation: e.target.value })} className={field} placeholder="Explicación" aria-label="Explicación" />
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={pending}
                onClick={() => run(() => vmEditQuestion(edit.id, edit.question, edit.options, edit.correct, edit.explanation))}
                className="rounded-full px-5 py-2.5 text-[16px] font-bold text-white disabled:opacity-60"
                style={{ background: INK }}
              >
                Guardar
              </button>
              <button type="button" onClick={() => setEdit(null)} className="rounded-full bg-[#eef4fb] px-5 py-2.5 text-[16px] font-semibold ring-1 ring-black/10">
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div key={q.id} className="rounded-[24px] bg-white p-4 shadow-[0_8px_24px_-18px_rgba(20,40,90,.35)] ring-1 ring-black/[.06] sm:p-5" style={{ color: INK }}>
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 text-[15px] leading-snug" style={{ color: INK2 }}>
                <span className="font-semibold" style={{ color: INK }}>
                  {q.course}
                </span>{" "}
                · {q.lesson}
              </p>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[14px] font-bold ${q.status === "aprobada" ? "bg-[#14161f] text-white" : q.status === "rechazada" ? "bg-white line-through ring-1 ring-black/25" : "bg-[#eef4fb] ring-1 ring-black/10"}`}
              >
                {q.status === "aprobada" ? "✓ Aprobada" : q.status === "rechazada" ? "Rechazada" : "Por revisar"}
              </span>
            </div>
            <p className="mt-2 text-[18px] font-bold leading-snug">{q.question}</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {q.options.map((o, i) => {
                const ok = i === q.correct;
                return (
                  <li
                    key={i}
                    className={`flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[16px] leading-snug ${ok ? "bg-[#14161f] font-semibold text-white" : "bg-[#eef4fb]"}`}
                    style={ok ? undefined : { color: INK2 }}
                  >
                    <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[14px] font-bold ${ok ? "bg-white text-[#14161f]" : "bg-white ring-1 ring-black/10"}`}>
                      {ok ? "✓" : "ABCD"[i]}
                    </span>
                    {ok && <span className="sr-only">Correcta: </span>}
                    {o}
                  </li>
                );
              })}
            </ul>
            {q.explanation && (
              <p className="mt-2.5 text-[16px] leading-snug" style={{ color: INK2 }}>
                {q.explanation}
              </p>
            )}
            <div className="mt-4 grid grid-cols-3 gap-2 sm:flex">
              {q.status !== "aprobada" && (
                <button type="button" disabled={pending} onClick={() => run(() => vmReviewQuestion(q.id, "aprobada"))} className="rounded-full px-3 py-2.5 text-[16px] font-bold text-white disabled:opacity-60 sm:px-5" style={{ background: INK }}>
                  ✓ Aprobar
                </button>
              )}
              {q.status !== "rechazada" && (
                <button type="button" disabled={pending} onClick={() => run(() => vmReviewQuestion(q.id, "rechazada"))} className="rounded-full bg-white px-3 py-2.5 text-[16px] font-semibold ring-2 ring-black/20 hover:bg-[#eef4fb] disabled:opacity-60 sm:px-5">
                  ✕ Rechazar
                </button>
              )}
              <button type="button" onClick={() => setEdit(q)} className="rounded-full bg-[#eef4fb] px-3 py-2.5 text-[16px] font-semibold ring-1 ring-black/10 hover:bg-[#e2ebf6] sm:px-5">
                ✎ Corregir
              </button>
            </div>
          </div>
        ),
      )}
    </div>
  );
}
