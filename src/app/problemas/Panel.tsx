"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { borrarApuntado, borrarProblema, marcarProblema } from "@/lib/eventos/acciones";
import { lugar } from "./lugar";

export type Problema = { id: string; name: string; problem: string; done: number; zone: string | null; at: string; fresh: number };

export type Apuntado = { id: string; name: string; zone: string; at: string; told: number; fresh: number };

const when = (at: string) => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(`${at.replace(" ", "T")}Z`));
const clock = (at: string) => new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(`${at.replace(" ", "T")}Z`));
/** Llegado hace menos de un minuto. */
const Nuevo = () => <span className="ml-2 inline-block rounded-full bg-[#f7d150] px-2.5 py-0.5 align-middle text-[16px] font-bold text-[#14161f]">Nuevo</span>;

function Uno({ p }: { p: Problema }) {
  const [busy, start] = useTransition();
  const [bad, setBad] = useState(false);
  const run = (fn: () => Promise<void>) => start(async () => { setBad(false); await fn().catch(() => setBad(true)); });
  return (
    <li className={`rounded-[24px] p-5 [overflow-wrap:anywhere] ${p.done ? "bg-white/60" : "bg-white"}`}>
      <p className="text-[16px] text-[#5b6070]"><b className="text-[19px] text-[#14161f]">{p.name}</b>{p.fresh ? <Nuevo /> : null}{lugar(p.zone) && <> · <b className="text-[#14161f]">📍 {lugar(p.zone)}</b></>} · <span suppressHydrationWarning>{when(p.at)}</span>{p.done ? " · ✓ Resuelto" : ""}</p>
      <p className="mt-2 whitespace-pre-line text-[20px] leading-snug">{p.problem}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => run(() => marcarProblema(p.id, !p.done))} className={`min-h-12 rounded-full px-5 text-[17px] font-bold disabled:opacity-60 ${p.done ? "bg-black/[.06]" : "bg-[#14161f] text-white"}`}>{p.done ? "Volver a ponerlo" : "Marcar resuelto"}</button>
        <button type="button" disabled={busy} onClick={() => confirm(`¿Borrar el problema de ${p.name}? No se puede recuperar.`) && run(() => borrarProblema(p.id))} className="min-h-12 rounded-full px-4 text-[17px] font-semibold text-[#5b6070]">Borrar</button>
      </div>
      {bad && <p role="alert" className="mt-2 text-[16px] font-semibold text-[#b91c1c]">No se ha guardado. Prueba otra vez.</p>}
    </li>
  );
}

function Persona({ a }: { a: Apuntado }) {
  const [busy, start] = useTransition();
  return (
    <li className="flex items-center gap-3 px-5 py-3 [overflow-wrap:anywhere]">
      <p className="min-w-0 flex-1"><b className="block text-[19px] leading-snug">{a.name}{a.fresh ? <Nuevo /> : null}</b><span className="text-[16px] text-[#5b6070]">{lugar(a.zone) || "Sin lugar"} · <span suppressHydrationWarning>{when(a.at)}</span>{a.told ? " · ✓ Ha contado su problema" : ""}</span></p>
      <button type="button" disabled={busy} onClick={() => confirm(`¿Quitar a ${a.name} de la lista?`) && start(() => borrarApuntado(a.id).catch(() => alert("No se ha quitado. Prueba otra vez.")))} className="min-h-12 flex-none rounded-full px-3 text-[16px] font-semibold text-[#5b6070] disabled:opacity-60">Quitar</button>
    </li>
  );
}

export default function Panel({ people, problems, taps, now, mails, fail }: { people: Apuntado[]; problems: Problema[]; taps: number; now: string; mails: { gente: number; enviados: number }; fail: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<"gente" | "problemas">("gente");
  const [copied, setCopied] = useState(false);
  // Cada 3 s, sin pedir otra vez hasta que llega la anterior; al volver a la pestaña, en el momento
  const [loading, start] = useTransition();
  const busy = useRef(false);
  useEffect(() => { busy.current = loading; }, [loading]);
  useEffect(() => {
    const ask = () => { if (document.visibilityState === "visible" && navigator.onLine && !busy.current) start(() => router.refresh()); };
    const t = setInterval(ask, 3000);
    document.addEventListener("visibilitychange", ask);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", ask); };
  }, [router]);
  const todo = problems.filter((p) => !p.done);
  const copy = async () => {
    await navigator.clipboard.writeText(todo.map((p, i) => `${i + 1}. ${p.name}${lugar(p.zone) && ` (${lugar(p.zone)})`}: ${p.problem}`).join("\n\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const tabs = [["gente", people.length, people.length === 1 ? "apuntado" : "apuntados"], ["problemas", problems.length, problems.length === 1 ? "problema" : "problemas"]] as const;
  return (
    <>
      <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[16px] font-semibold">
        <i aria-hidden className="size-3 animate-pulse rounded-full bg-[#1fb578]" />
        <span>En directo · actualizado a las <span className="tabular-nums" suppressHydrationWarning>{clock(now)}</span></span>
      </p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {tabs.map(([k, n, label]) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`rounded-[24px] p-5 text-left ${tab === k ? "bg-[#14161f] text-white" : "bg-white"}`}>
            <b className="block text-[44px] font-extrabold leading-none tabular-nums">{n}</b>
            <span className="text-[18px] font-semibold">{label}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-[16px] text-[#5b6070]">Han tocado «añadir al calendario» {taps} {taps === 1 ? "vez" : "veces"}.</p>
      <p className="mt-1 text-[16px] text-[#5b6070]">Avisos por correo: {mails.gente} {mails.gente === 1 ? "persona" : "personas"} · {mails.enviados} {mails.enviados === 1 ? "enviado" : "enviados"}.</p>
      {fail && (
        <p role="alert" className="mt-2 rounded-[20px] border-2 border-[#b91c1c] bg-white p-4 text-[17px] font-semibold">
          {fail.startsWith("tope") ? "Resend ha llegado a su tope de correos: los avisos no salen. Sube de plan en resend.com." : `Algún aviso no ha salido (${fail.split("|")[0]}).`} <span suppressHydrationWarning>Último fallo: {new Date(fail.split("|")[1]).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}.</span>
        </p>
      )}
      {tab === "gente" ? (
        people.length ? <ul className="mt-4 divide-y divide-black/[.07] rounded-[24px] bg-white py-2">{people.map((a) => <Persona key={a.id} a={a} />)}</ul> : <p className="mt-4 rounded-[24px] bg-white p-6 text-[18px]">Todavía no se ha apuntado nadie.</p>
      ) : problems.length ? (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[20px] font-bold">{todo.length} por resolver · {problems.length - todo.length} resueltos</p>
            {todo.length > 0 && <button type="button" onClick={copy} className="min-h-12 rounded-full bg-[#f7d150] px-5 text-[17px] font-bold">{copied ? "✓ Copiados" : "Copiar todos"}</button>}
          </div>
          <ul className="mt-4 grid gap-3">{problems.map((p) => <Uno key={p.id} p={p} />)}</ul>
        </>
      ) : <p className="mt-4 rounded-[24px] bg-white p-6 text-[18px]">Todavía no ha escrito nadie.</p>}
    </>
  );
}
