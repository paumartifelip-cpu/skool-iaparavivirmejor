"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { claimObjective } from "@/lib/core/client-actions";
import { fireworks, sounds } from "@/lib/core/fx";
import type { GoalView } from "@/lib/game/objectives";

type Claimed = Awaited<ReturnType<typeof claimObjective>>;

const BLUE = "#0b57d0";
const GREEN = "#137333";

/** El paso que toca de los Primeros pasos, en claro: qué hacer, el premio, qué abre y el botón (ir o reclamar). */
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
      <div className="rounded-[24px] p-7 ring-1 ring-black/[.08]" style={{ background: "#e6f4ea" }}>
        <p className="text-[12px] font-semibold uppercase tracking-[.18em]" style={{ color: GREEN }}>
          Premio reclamado
        </p>
        <p className="mt-2 text-[26px] font-semibold tracking-[-0.02em]" style={{ color: "#1f1f1f" }}>
          Te llevas {done.reward}
        </p>
        {done.opens && (
          <p className="mt-1 text-[16px]" style={{ color: "#444746" }}>
            Se abre <b>{done.opens}</b>.
          </p>
        )}
        <Link href={done.href} className="ps-sel mt-5 inline-block rounded-full px-6 py-3 text-[15px] font-semibold text-white" style={{ background: GREEN }}>
          {done.opens ? `Ir a ${done.opens}` : "Seguir jugando"}
        </Link>
      </div>
    );

  return (
    <div className="rounded-[24px] p-7 ring-1 sm:p-8" style={{ background: ready ? "#e6f4ea" : "#fff", ["--tw-ring-color" as string]: ready ? "rgba(19,115,51,.35)" : "rgba(0,0,0,.08)" }}>
      <p className="text-[12px] font-semibold uppercase tracking-[.18em]" style={{ color: ready ? GREEN : BLUE }}>
        {ready ? "Paso cumplido" : `Paso ${goal.n} de ${total}`}
      </p>
      <p className="mt-2 text-[28px] font-semibold leading-tight tracking-[-0.025em]" style={{ color: "#1f1f1f" }}>
        {goal.goal}
      </p>
      {!ready && (
        <p className="mt-2 max-w-[620px] text-[16px] leading-relaxed" style={{ color: "#444746" }}>
          {goal.how}
        </p>
      )}

      <dl className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[16px] p-4" style={{ background: "#f0f4f9" }}>
          <dt className="text-[12px] font-semibold uppercase tracking-[.14em]" style={{ color: "#747775" }}>
            Premio
          </dt>
          <dd className="mt-1 text-[17px] font-semibold" style={{ color: "#1f1f1f" }}>
            {goal.rewardText}
          </dd>
        </div>
        <div className="rounded-[16px] p-4" style={{ background: "#f0f4f9" }}>
          <dt className="text-[12px] font-semibold uppercase tracking-[.14em]" style={{ color: "#747775" }}>
            Abre
          </dt>
          <dd className="mt-1 text-[17px] font-semibold" style={{ color: "#1f1f1f" }}>
            {goal.opensName || "—"}
          </dd>
        </div>
      </dl>

      {goal.needN > 1 && !ready && (
        <div className="mt-5 flex max-w-[380px] items-center gap-3">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: "#e1e3e1" }}>
            <span className="block h-full rounded-full" style={{ width: `${(goal.have / goal.needN) * 100}%`, background: BLUE }} />
          </span>
          <span className="text-[14px] tabular-nums" style={{ color: "#747775" }}>
            {goal.have} de {goal.needN}
          </span>
        </div>
      )}

      {error && (
        <p className="mt-3 text-[14px]" style={{ color: "#b3261e" }}>
          {error}
        </p>
      )}

      <div className="mt-7">
        {ready ? (
          <button type="button" disabled={pending} onClick={claim} className="ps-sel rounded-full px-7 py-3.5 text-[16px] font-semibold text-white disabled:opacity-60" style={{ background: GREEN }}>
            {pending ? "Reclamando…" : "Reclamar premio"}
          </button>
        ) : (
          <Link href={goal.href} className="ps-sel inline-block rounded-full px-7 py-3.5 text-[16px] font-semibold text-white" style={{ background: BLUE }}>
            {goal.go}
          </Link>
        )}
      </div>
    </div>
  );
}
