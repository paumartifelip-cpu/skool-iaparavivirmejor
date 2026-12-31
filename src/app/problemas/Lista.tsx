"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { borrarProblema, marcarProblema } from "@/lib/eventos/acciones";

export type Problema = { id: string; evento: string; name: string; problem: string; done: number; at: string };

const when = (at: string) => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(`${at.replace(" ", "T")}Z`));

function Uno({ p }: { p: Problema }) {
  const [busy, start] = useTransition();
  const [bad, setBad] = useState(false);
  const run = (fn: () => Promise<void>) => start(async () => { setBad(false); await fn().catch(() => setBad(true)); });
  return (
    <li className={`rounded-[24px] p-5 [overflow-wrap:anywhere] ${p.done ? "bg-white/60" : "bg-white"}`}>
      <p className="text-[16px] text-[#5b6070]"><b className="text-[19px] text-[#14161f]">{p.name}</b> · <span suppressHydrationWarning>{when(p.at)}</span>{p.done ? " · ✓ Resuelto" : ""}</p>
      <p className="mt-2 whitespace-pre-line text-[20px] leading-snug">{p.problem}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => run(() => marcarProblema(p.id, !p.done))} className={`min-h-12 rounded-full px-5 text-[17px] font-bold disabled:opacity-60 ${p.done ? "bg-black/[.06]" : "bg-[#14161f] text-white"}`}>{p.done ? "Volver a ponerlo" : "Marcar resuelto"}</button>
        <button type="button" disabled={busy} onClick={() => confirm(`¿Borrar el problema de ${p.name}? No se puede recuperar.`) && run(() => borrarProblema(p.id))} className="min-h-12 rounded-full px-4 text-[17px] font-semibold text-[#5b6070]">Borrar</button>
      </div>
      {bad && <p role="alert" className="mt-2 text-[16px] font-semibold text-[#b91c1c]">No se ha guardado. Prueba otra vez.</p>}
    </li>
  );
}

export default function Lista({ list }: { list: Problema[] }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 15_000);
    return () => clearInterval(t);
  }, [router]);
  const todo = list.filter((p) => !p.done);
  const copy = async () => {
    await navigator.clipboard.writeText(todo.map((p, i) => `${i + 1}. ${p.name}: ${p.problem}`).join("\n\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  if (!list.length) return <p className="mt-6 rounded-[24px] bg-white p-6 text-[18px]">Todavía no ha escrito nadie.</p>;
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[20px] font-bold">{todo.length} por resolver · {list.length - todo.length} resueltos</p>
        {todo.length > 0 && <button type="button" onClick={copy} className="min-h-12 rounded-full bg-[#f7d150] px-5 text-[17px] font-bold">{copied ? "✓ Copiados" : "Copiar todos"}</button>}
      </div>
      <ul className="mt-4 grid gap-3">{list.map((p) => <Uno key={p.id} p={p} />)}</ul>
    </>
  );
}
