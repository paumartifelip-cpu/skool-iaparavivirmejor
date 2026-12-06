"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { vmEditQuestion, vmReviewMany, vmReviewQuestion } from "@/lib/core/client-actions";

type Q = { id: string; question: string; options: string[]; correct: number; explanation: string; lesson: string; course: string; status: string };

/** Revisar las preguntas del juego: aprobar las buenas, rechazar o corregir las demás. */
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
          className="rounded-full vm-white px-5 py-2.5 text-[14px] font-semibold"
        >
          Aprobar las {pendingIds.length} de esta página
        </button>
      )}
      {msg && <p className="text-[#ff8a80]">{msg}</p>}
      {items.map((q) =>
        edit?.id === q.id ? (
          <div key={q.id} className="space-y-2 rounded-[20px] bg-white/[.08] p-4 ring-1 ring-white/20">
            <textarea value={edit.question} onChange={(e) => setEdit({ ...edit, question: e.target.value })} className="w-full rounded-xl bg-black/30 p-3 text-[15px]" rows={2} />
            {edit.options.map((o, i) => (
              <label key={i} className="flex items-center gap-2">
                <input type="radio" checked={edit.correct === i} onChange={() => setEdit({ ...edit, correct: i })} />
                <input
                  value={o}
                  onChange={(e) => setEdit({ ...edit, options: edit.options.map((x, k) => (k === i ? e.target.value : x)) })}
                  className="flex-1 rounded-xl bg-black/30 px-3 py-2 text-[14px]"
                />
              </label>
            ))}
            <input value={edit.explanation} onChange={(e) => setEdit({ ...edit, explanation: e.target.value })} className="w-full rounded-xl bg-black/30 px-3 py-2 text-[14px]" placeholder="Explicación" />
            <div className="flex gap-2">
              <button type="button" disabled={pending} onClick={() => run(() => vmEditQuestion(edit.id, edit.question, edit.options, edit.correct, edit.explanation))} className="rounded-full vm-white px-4 py-2 text-[14px] font-semibold">
                Guardar
              </button>
              <button type="button" onClick={() => setEdit(null)} className="rounded-full bg-white/10 px-4 py-2 text-[14px]">
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div key={q.id} className="rounded-[20px] bg-white/[.05] p-4 ring-1 ring-white/10">
            <p className="text-[12px] text-white/45">
              {q.course} · {q.lesson} · <span className={q.status === "aprobada" ? "text-[#30d158]" : q.status === "rechazada" ? "text-[#ff453a]" : ""}>{q.status}</span>
            </p>
            <p className="mt-1 text-[16px] font-medium">{q.question}</p>
            <ul className="mt-2 grid gap-1 text-[14px] sm:grid-cols-2">
              {q.options.map((o, i) => (
                <li key={i} className={i === q.correct ? "font-semibold text-[#30d158]" : "text-white/70"}>
                  {i === q.correct ? "✓ " : "· "}
                  {o}
                </li>
              ))}
            </ul>
            {q.explanation && <p className="mt-1 text-[13px] text-white/45">{q.explanation}</p>}
            <div className="mt-3 flex gap-2">
              {q.status !== "aprobada" && (
                <button type="button" disabled={pending} onClick={() => run(() => vmReviewQuestion(q.id, "aprobada"))} className="rounded-full bg-[#30d158] px-4 py-1.5 text-[13px] font-semibold text-black">
                  Aprobar
                </button>
              )}
              {q.status !== "rechazada" && (
                <button type="button" disabled={pending} onClick={() => run(() => vmReviewQuestion(q.id, "rechazada"))} className="rounded-full bg-white/10 px-4 py-1.5 text-[13px]">
                  Rechazar
                </button>
              )}
              <button type="button" onClick={() => setEdit(q)} className="rounded-full bg-white/10 px-4 py-1.5 text-[13px]">
                Corregir
              </button>
            </div>
          </div>
        ),
      )}
    </div>
  );
}
