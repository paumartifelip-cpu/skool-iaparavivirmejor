"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { claimObjective } from "@/lib/core/client-actions";
import { fireworks, sounds } from "@/lib/core/fx";
import type { GoalView } from "@/lib/game/objectives";

type Claimed = Awaited<ReturnType<typeof claimObjective>>;

/** Un objetivo de los Primeros pasos: qué hacer, su premio, qué abre y, si ya está, el botón de reclamar. */
export default function NextGoal({ goal, total, big = false }: { goal: GoalView; total: number; big?: boolean }) {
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
      <div className="rounded-[28px] bg-[linear-gradient(135deg,#0a84ff,#5b2be0)] p-6 sm:p-8">
        <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-white/75">¡Premio reclamado!</p>
        <p className="mt-2 text-[26px] font-bold leading-tight">Te llevas {done.reward}</p>
        {done.opens && (
          <p className="mt-2 text-[17px] text-white/85">
            {done.emoji} Se abre <b>{done.opens}</b>
          </p>
        )}
        <Link href={done.href} className="ps-sel mt-5 inline-block rounded-full vm-white px-6 py-3 text-[16px] font-semibold">
          {done.opens ? `Ir a ${done.opens}` : "Seguir jugando"} →
        </Link>
      </div>
    );

  return (
    <div
      className={`flex flex-wrap items-center gap-5 rounded-[28px] p-6 ring-1 sm:p-7 ${ready ? "bg-[linear-gradient(135deg,rgba(48,209,88,.25),rgba(10,132,255,.2))] ring-[#30d158]/50" : "bg-white/[.06] ring-white/10"}`}
    >
      <span className={`grid shrink-0 place-items-center rounded-[22px] bg-white/10 ${big ? "h-20 w-20 text-[44px]" : "h-16 w-16 text-[34px]"}`}>{goal.emoji}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-white/55">
          {ready ? "¡Objetivo cumplido!" : `Siguiente objetivo · paso ${goal.n} de ${total}`}
        </p>
        <p className={`mt-1 font-bold leading-tight ${big ? "text-[28px]" : "text-[22px]"}`}>{goal.goal}</p>
        <p className="mt-1 text-[15px] text-white/65">
          {ready ? "" : `${goal.how} `}Premio: <b className="text-white">{goal.rewardText}</b>
          {goal.opensName ? ` · abre ${goal.opensEmoji} ${goal.opensName}` : ""}
        </p>
        {goal.needN > 1 && !ready && (
          <div className="mt-3 flex max-w-[320px] items-center gap-3">
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
              <span className="block h-full rounded-full bg-[#30d158]" style={{ width: `${(goal.have / goal.needN) * 100}%` }} />
            </span>
            <span className="text-[13px] tabular-nums text-white/60">
              {goal.have}/{goal.needN}
            </span>
          </div>
        )}
        {error && <p className="mt-2 text-[14px] text-[#ff8a80]">{error}</p>}
      </div>
      {ready ? (
        <button type="button" disabled={pending} onClick={claim} className="ps-sel ps-big rounded-full bg-[#30d158] px-7 py-3.5 text-[17px] font-bold text-black disabled:opacity-60">
          {pending ? "Reclamando…" : "Reclamar premio"}
        </button>
      ) : (
        <Link href={goal.href} className="ps-sel rounded-full vm-white px-6 py-3 text-[16px] font-semibold">
          {goal.go} →
        </Link>
      )}
    </div>
  );
}
