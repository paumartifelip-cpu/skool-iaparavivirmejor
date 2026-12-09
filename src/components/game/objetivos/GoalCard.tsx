"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { claimObjective } from "@/lib/core/client-actions";
import { fireworks, sounds } from "@/lib/core/fx";
import type { GoalView } from "@/lib/game/objectives";

type Claimed = Awaited<ReturnType<typeof claimObjective>>;

const BLUE = "#4da6ff";
const GREEN = "#34d399";

/** El paso que toca de los Primeros pasos, estilo consola PS5 minimalista. */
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
      <div className="rounded-[22px] p-7 ring-1 ring-[#34d399]/35 backdrop-blur-md" style={{ background: "rgba(52,211,153,.14)" }}>
        <p className="text-[12px] font-semibold uppercase tracking-[.2em]" style={{ color: GREEN }}>
          Premio reclamado
        </p>
        <p className="mt-2 text-[26px] font-semibold tracking-[-0.02em] text-white">
          Te llevas {done.reward}
        </p>
        {done.opens && (
          <p className="mt-1 text-[16px] text-white/75">
            Se abre <b>{done.opens}</b>.
          </p>
        )}
        <Link href={done.href} className="ps-sel mt-5 inline-block rounded-full bg-white px-6 py-3 text-[15px] font-semibold text-[#070a17]">
          {done.opens ? `Ir a ${done.opens}` : "Seguir jugando"}
        </Link>
      </div>
    );

  return (
    <div
      className="rounded-[22px] p-7 ring-1 backdrop-blur-md sm:p-8"
      style={{
        background: ready ? "linear-gradient(135deg, rgba(52,211,153,.18) 0%, rgba(255,255,255,.04) 75%)" : "rgba(255,255,255,.05)",
        ["--tw-ring-color" as string]: ready ? "rgba(52,211,153,.4)" : "rgba(255,255,255,.12)",
      }}
    >
      <p className="text-[12px] font-semibold uppercase tracking-[.2em]" style={{ color: ready ? GREEN : BLUE }}>
        {ready ? "Paso cumplido" : `Paso ${goal.n} de ${total}`}
      </p>
      <p className="mt-2 text-[28px] font-semibold leading-tight tracking-[-0.025em] text-white">
        {goal.goal}
      </p>
      {!ready && (
        <p className="mt-2 max-w-[620px] text-[16px] leading-relaxed text-white/70">
          {goal.how}
        </p>
      )}

      <dl className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[16px] bg-white/[.05] p-4 ring-1 ring-white/[.08]">
          <dt className="text-[11px] font-semibold uppercase tracking-[.16em] text-white/50">
            Premio
          </dt>
          <dd className="mt-1 text-[17px] font-semibold text-white">
            {goal.rewardText}
          </dd>
        </div>
        <div className="rounded-[16px] bg-white/[.05] p-4 ring-1 ring-white/[.08]">
          <dt className="text-[11px] font-semibold uppercase tracking-[.16em] text-white/50">
            Abre
          </dt>
          <dd className="mt-1 text-[17px] font-semibold text-white">
            {goal.opensName || "—"}
          </dd>
        </div>
      </dl>

      {goal.needN > 1 && !ready && (
        <div className="mt-5 flex max-w-[380px] items-center gap-3">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[.10]">
            <span className="block h-full rounded-full" style={{ width: `${(goal.have / goal.needN) * 100}%`, background: BLUE, boxShadow: "0 0 12px rgba(77,166,255,.45)" }} />
          </span>
          <span className="text-[14px] tabular-nums text-white/60">
            {goal.have} de {goal.needN}
          </span>
        </div>
      )}

      {error && (
        <p className="mt-3 text-[14px] text-[#ff6b6b]">
          {error}
        </p>
      )}

      <div className="mt-7">
        {ready ? (
          <button type="button" disabled={pending} onClick={claim} className="ps-sel rounded-full bg-[#34d399] px-7 py-3.5 text-[15px] font-semibold text-[#070a17] disabled:opacity-60">
            {pending ? "Reclamando…" : "Reclamar premio"}
          </button>
        ) : (
          <Link href={goal.href} className="ps-sel inline-block rounded-full bg-white px-7 py-3.5 text-[15px] font-semibold text-[#070a17]">
            {goal.go}
          </Link>
        )}
      </div>
    </div>
  );
}
