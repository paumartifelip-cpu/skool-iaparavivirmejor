"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { claimObjective } from "@/lib/core/client-actions";
import { fireworks, sounds } from "@/lib/core/fx";
import { PICK_EVENT } from "@/components/vm/VmHome";
import type { GoalView } from "@/lib/game/objectives";
import { EmojiIcon } from "@/components/ui/EmojiText";

type Claimed = Awaited<ReturnType<typeof claimObjective>>;

/** Un objetivo de los Primeros pasos: qué hacer, su premio, qué abre y, si ya está, el botón de reclamar. */
export default function NextGoal({ goal, total, big = false, soon = null }: { goal: GoalView; total: number; big?: boolean; soon?: string | null }) {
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
            <EmojiIcon emoji={done.emoji} size={22} className="-my-1 mr-1.5 align-middle" />Se abre <b>{done.opens}</b>
          </p>
        )}
        {done.later && <p className="mt-2 text-[17px] text-white/85">🔒 {done.later}</p>}
        <Link href={done.href} className="ps-sel mt-5 inline-block rounded-full vm-white px-6 py-3 text-[16px] font-semibold">
          {done.opens ? `Ir a ${done.opens}` : "Seguir jugando"} →
        </Link>
      </div>
    );

  return (
    <div
      data-tour-spot="juego-paso"
      className={`flex shrink-0 items-center gap-3 rounded-[22px] p-3.5 max-sm:rounded-[18px] max-sm:ring-0 ring-1 sm:flex-wrap sm:gap-5 sm:rounded-[28px] sm:p-7 ${ready ? "bg-[linear-gradient(135deg,rgba(48,209,88,.25),rgba(10,132,255,.2))] ring-[#30d158]/50" : "bg-white/[.06] ring-white/10"}`}
    >
      <span className={`grid max-sm:hidden shrink-0 place-items-center rounded-[16px] bg-white/10 sm:rounded-[22px] ${big ? "h-12 w-12 text-[26px] sm:h-20 sm:w-20 sm:text-[44px]" : "h-12 w-12 text-[26px] sm:h-16 sm:w-16 sm:text-[34px]"}`}><EmojiIcon emoji={goal.emoji} size={big ? 60 : 46} fallback="objetivos" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold text-white/75 max-sm:text-[13px] max-sm:font-normal max-sm:text-white/55 sm:text-[13px] sm:uppercase sm:tracking-[.2em] sm:text-white/55">
          {ready ? "¡Objetivo cumplido!" : `Paso ${goal.n} de ${total}`}
        </p>
        <p className={`font-bold leading-tight max-sm:font-medium sm:mt-1 ${big ? "text-[17px] sm:text-[28px]" : "text-[17px] sm:text-[22px]"}`}>{goal.goal}</p>
        <p className="mt-0.5 max-sm:hidden text-[13px] leading-snug text-white/65 sm:mt-1 sm:text-[15px]">
          {ready ? "" : `${goal.how} `}Premio: <b className="text-white">{goal.rewardText}</b>
          {goal.opensName ? ` · abre ${goal.opensEmoji} ${goal.opensName}` : ""}
        </p>
        {goal.needN > 1 && !ready && (
          <div className="mt-3 max-sm:mt-1.5 flex max-w-[320px] items-center gap-3">
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
              <span className="block h-full rounded-full bg-[#30d158]" style={{ width: `${(goal.have / goal.needN) * 100}%` }} />
            </span>
            <span className="text-[13px] tabular-nums text-white/60">
              {goal.have}/{goal.needN}
            </span>
          </div>
        )}
        {/* Ya lo podría hacer, pero lo que necesita llega otro día (una novedad por día de juego) */}
        {goal.wait && <p className="mt-1 text-[15px] font-semibold leading-snug text-white sm:text-[16px]">🔒 {goal.wait}</p>}
        {soon && <p className="mt-1.5 text-[14px] leading-snug text-white/75 sm:text-[15px]">🔒 {soon}</p>}
        {error && <p className="mt-2 text-[14px] text-[#ff8a80]">{error}</p>}
      </div>
      {goal.wait && !ready ? null : ready ? (
        <button type="button" disabled={pending} onClick={claim} className="ps-sel ps-big shrink-0 rounded-full bg-[#30d158] px-4 py-2.5 max-sm:min-h-12 text-[15px] font-bold text-black disabled:opacity-60 sm:px-7 sm:py-3.5 sm:text-[17px]">
          {pending ? "Reclamando…" : <>Reclamar<span className="max-sm:hidden"> premio</span></>}
        </button>
      ) : (
        <Link
          href={goal.href}
          // En el móvil ya se ve el mapa: en vez de no pasar nada, elige un país y abre su ficha
          onClick={(e) => {
            if (!goal.href.startsWith("/juego#") || !window.matchMedia("(max-width: 767px)").matches) return;
            e.preventDefault();
            window.dispatchEvent(new CustomEvent(PICK_EVENT, { detail: goal.id === "reto" }));
          }}
          className="ps-sel max-sm:min-h-12 max-sm:content-center shrink-0 rounded-full vm-white px-4 py-2.5 text-[15px] font-semibold sm:px-6 sm:py-3 sm:text-[16px]">
          {goal.go}<span className="max-sm:hidden"> →</span>
        </Link>
      )}
    </div>
  );
}
