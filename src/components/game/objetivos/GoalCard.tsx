"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { claimObjective } from "@/lib/core/client-actions";
import { fireworks, sounds } from "@/lib/core/fx";
import { textoIr } from "@/components/game/como-se-abre";
import type { GoalView } from "@/lib/game/objectives";

type Claimed = Awaited<ReturnType<typeof claimObjective>>;

const BLUE = "#0a84ff";
const GREEN = "#16a34a";

/** El paso que toca de los Primeros pasos, en claro con estilo consola PS5. */
export default function GoalCard({ goal, total }: { goal: GoalView; total: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState<Claimed | null>(null);
  const [error, setError] = useState("");
  const ready = goal.state === "reclamar";

  function claim() {
    setError("");
    start(async () => {
      try {
        const r = await claimObjective(goal.id);
        sounds.coins();
        fireworks(3);
        setDone(r);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se ha podido reclamar.");
      }
    });
  }

  if (done)
    return (
      <div className="rounded-[24px] p-7 ring-1 ring-[#16a34a]/25 max-sm:p-5" style={{ background: "rgba(22,163,74,.10)" }}>
        <p className="text-[12px] font-bold uppercase tracking-[.2em]" style={{ color: GREEN }}>
          Premio reclamado
        </p>
        <p className="mt-2 text-[26px] font-semibold tracking-[-0.02em] text-[#111827]">
          Te llevas {done.reward}
        </p>
        {done.opens && (
          <p className="mt-1 text-[16px] text-[#3f4756]">
            Se abre <b>{done.opens}</b>.
          </p>
        )}
        {done.later && <p className="mt-1 text-[16px] text-[#3f4756]">🔒 {done.later}</p>}
        <Link href={done.href} className="ps-sel mt-5 inline-block rounded-full px-6 py-3 text-[15px] font-semibold text-white max-sm:flex max-sm:min-h-12 max-sm:items-center max-sm:justify-center max-sm:!text-[17px]" style={{ background: GREEN }}>
          {done.opens ? `Ir a ${done.opens}` : "Seguir jugando"}
        </Link>
      </div>
    );

  return (
    <div
      className="rounded-[24px] p-7 max-sm:flex max-sm:flex-col max-sm:p-5 shadow-[0_10px_30px_-16px_rgba(15,23,42,.12)] ring-1 sm:p-8"
      style={{
        background: ready ? "rgba(22,163,74,.08)" : "#ffffff",
        ["--tw-ring-color" as string]: ready ? "rgba(22,163,74,.3)" : "rgba(0,0,0,.07)",
      }}
    >
      <p className="text-[12px] font-bold uppercase tracking-[.2em] max-sm:!text-[17px] max-sm:normal-case max-sm:tracking-normal" style={{ color: ready ? GREEN : BLUE }}>
        {ready ? "Paso cumplido" : `Paso ${goal.n} de ${total}`}
      </p>
      <p className="mt-2 text-[28px] font-semibold max-sm:mt-1 leading-tight tracking-[-0.025em] text-[#111827]">
        {goal.goal}
      </p>
      {!ready && (
        <p className="mt-2 max-w-[620px] text-[16px] max-sm:order-5 max-sm:mt-4 max-sm:!leading-snug leading-relaxed text-[#3f4756]">
          {goal.how}
        </p>
      )}

      <p className="mt-1.5 text-[16px] leading-snug text-[#3f4756] sm:hidden">
        Premio: <b>{goal.rewardText}</b>
      </p>
      <dl className="max-sm:hidden mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[16px] bg-[#f4f7fc] p-4 ring-1 ring-black/[.05]">
          <dt className="text-[11px] font-bold uppercase tracking-[.16em] text-[#6b7280]">
            Premio
          </dt>
          <dd className="mt-1 text-[17px] font-semibold text-[#111827]">
            {goal.rewardText}
          </dd>
        </div>
        <div className="rounded-[16px] bg-[#f4f7fc] p-4 ring-1 ring-black/[.05]">
          <dt className="text-[11px] font-bold uppercase tracking-[.16em] text-[#6b7280]">
            Abre
          </dt>
          <dd className="mt-1 text-[17px] font-semibold text-[#111827]">
            {goal.opensName || "—"}
          </dd>
        </div>
      </dl>

      {goal.needN > 1 && !ready && (
        <div className="mt-5 flex max-w-[380px] items-center gap-3">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[.08]">
            <span className="block h-full rounded-full" style={{ width: `${(goal.have / goal.needN) * 100}%`, background: BLUE }} />
          </span>
          <span className="text-[14px] tabular-nums text-[#6b7280]">
            {goal.have} de {goal.needN}
          </span>
        </div>
      )}

      {error && (
        <p className="mt-3 text-[14px] text-[#dc2626]">
          {error}
        </p>
      )}

      <div className="mt-7 max-sm:mt-4">
        {ready ? (
          <button type="button" disabled={pending} onClick={claim} className="ps-sel rounded-full px-7 py-3.5 text-[15px] font-semibold text-white disabled:opacity-60 max-sm:min-h-12 max-sm:w-full max-sm:!text-[17px]" style={{ background: GREEN }}>
            {pending ? "Reclamando…" : "Reclamar premio"}
          </button>
        ) : goal.wait ? (
          // Lo que necesita llega otro día: lo dice en vez del botón
          <p className="rounded-[16px] bg-[#f4f7fc] px-4 py-3 text-[17px] font-semibold text-[#111827] ring-1 ring-black/[.05]">🔒 {goal.wait}</p>
        ) : (
          <Link href={goal.href} className="ps-sel inline-block rounded-full bg-[#111827] px-7 py-3.5 text-[15px] font-semibold text-white max-sm:flex max-sm:min-h-12 max-sm:items-center max-sm:justify-center max-sm:!text-[17px]">
            <span className="max-sm:hidden">{goal.go}</span>
            <span className="sm:hidden">{textoIr(goal.go)}</span>
          </Link>
        )}
      </div>
    </div>
  );
}
