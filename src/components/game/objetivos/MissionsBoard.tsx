"use client";

import { useState, useTransition } from "react";
import Coin from "@/components/rewards/coins/Coin";
import { claimWeekly, openChest } from "@/lib/core/client-actions";
import { fireworks, haptic, rain, sounds } from "@/lib/core/fx";
import { DAILY_CHEST } from "@/lib/rewards/earn-rules";
import type { DailyState, WeeklyState } from "@/lib/rewards/quests";

const INK = "#f5f7fa";
const MUTE = "rgba(255,255,255,.52)";
const LINE = "rgba(255,255,255,.10)";
const BLUE = "#4da6ff";
const GREEN = "#34d399";
const GREEN_SOFT = "rgba(52,211,153,.16)";

function Bar({ done, goal }: { done: number; goal: number }) {
  return (
    <span className="block h-1.5 overflow-hidden rounded-full bg-white/[.10]">
      <span className="block h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, (done / goal) * 100)}%`, background: BLUE, boxShadow: "0 0 10px rgba(77,166,255,.45)" }} />
    </span>
  );
}

/** Las misiones de hoy (con su cofre sorpresa) y la misión de la semana, en claro y sin iconos. */
export default function MissionsBoard({ daily, weekly }: { daily: DailyState; weekly: WeeklyState }) {
  const [chest, setChest] = useState<number | null>(daily.claimedXp);
  const [opening, setOpening] = useState(false);
  const [weeklyXp, setWeeklyXp] = useState<number | null>(weekly.claimedXp);
  const [, start] = useTransition();
  const doneCount = daily.quests.filter((q) => q.done >= q.goal).length;
  const wDone = weekly.quest.done >= weekly.quest.goal;

  function open() {
    setOpening(true);
    start(async () => {
      try {
        const r = await openChest();
        haptic([8, 60, 8, 60, 8]);
        await new Promise((res) => setTimeout(res, 900));
        setChest(r.xp);
        if (!r.already) {
          if (r.xp >= 20) {
            sounds.coins();
            rain(["coin", "coin"], 45, 2600);
            fireworks(4);
          } else sounds.fanfare();
          haptic([20, 40, 60]);
        }
      } catch (e) {
        alert((e as Error).message);
      } finally {
        setOpening(false);
      }
    });
  }

  function claim() {
    start(async () => {
      try {
        const r = await claimWeekly();
        setWeeklyXp(r.xp);
        if (!r.already) {
          sounds.fanfare();
          haptic([20, 40, 60]);
          fireworks(5);
        }
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  return (
    <div className="space-y-12">
      <section>
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-[20px] font-semibold tracking-[-0.015em]" style={{ color: INK }}>
            Hoy
          </h2>
          <span className="text-[14px] tabular-nums" style={{ color: MUTE }}>
            {doneCount} de {daily.quests.length} hechas
          </span>
        </div>
        <div className="overflow-hidden rounded-[22px] bg-white/[.045] ring-1 ring-white/[.10] backdrop-blur-md">
          <ol>
            {daily.quests.map((q, i) => {
              const ok = q.done >= q.goal;
              return (
                <li key={q.code} className="flex items-center gap-5 px-6 py-5" style={{ borderTop: i ? `1px solid ${LINE}` : undefined }}>
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[15px] font-semibold tabular-nums"
                    style={ok ? { background: GREEN_SOFT, color: GREEN } : { background: "rgba(255,255,255,.08)", color: MUTE }}
                  >
                    {ok ? "✓" : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-semibold" style={{ color: ok ? MUTE : INK }}>
                      {q.text}
                    </p>
                    {q.goal > 1 && !ok && (
                      <div className="mt-2 flex max-w-[320px] items-center gap-3">
                        <span className="flex-1">
                          <Bar done={q.done} goal={q.goal} />
                        </span>
                        <span className="text-[13px] tabular-nums" style={{ color: MUTE }}>
                          {q.done}/{q.goal}
                        </span>
                      </div>
                    )}
                  </div>
                  <span className="hidden shrink-0 text-[13px] font-semibold sm:block" style={{ color: ok ? GREEN : MUTE }}>
                    {ok ? "Hecha" : "Pendiente"}
                  </span>
                </li>
              );
            })}
          </ol>

          {/* El cofre sorpresa del día */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-6" style={{ borderTop: `1px solid ${LINE}`, background: chest !== null ? GREEN_SOFT : daily.complete ? "rgba(245,158,11,.15)" : "rgba(255,255,255,.02)" }}>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold uppercase tracking-[.18em]" style={{ color: MUTE }}>
                Cofre sorpresa del día
              </p>
              {chest !== null ? (
                <p className="mt-1 flex items-center gap-1.5 text-[22px] font-semibold" style={{ color: GREEN }}>
                  +{chest} <Coin size={18} /> <span className="text-[15px] font-medium" style={{ color: MUTE }}>· mañana hay misiones nuevas</span>
                </p>
              ) : (
                <p className="mt-1 text-[16px]" style={{ color: INK }}>
                  {daily.complete ? "Misiones hechas. Ya puedes abrirlo." : `Haz las ${daily.quests.length} misiones para abrirlo: de ${DAILY_CHEST.min} a ${DAILY_CHEST.big} monedas.`}
                </p>
              )}
            </div>
            {chest === null && daily.complete && (
              <button onClick={open} disabled={opening} className={`ps-sel rounded-full bg-white px-6 py-3 text-[15px] font-semibold text-[#070a17] ${opening ? "chest-open" : "chest-ready"}`}>
                {opening ? "Abriendo…" : "Abrir el cofre"}
              </button>
            )}
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-[20px] font-semibold tracking-[-0.015em]" style={{ color: INK }}>
            Esta semana
          </h2>
          <span className="text-[14px]" style={{ color: MUTE }}>
            Termina en {weekly.endsIn}
          </span>
        </div>
        <div className="rounded-[22px] bg-white/[.045] p-6 ring-1 ring-white/[.10] backdrop-blur-md sm:p-7">
          <p className="text-[22px] font-semibold leading-snug tracking-[-0.015em]" style={{ color: INK }}>
            {weekly.quest.text}
          </p>
          <div className="mt-4 flex max-w-[420px] items-center gap-3">
            <span className="flex-1">
              <Bar done={weekly.quest.done} goal={weekly.quest.goal} />
            </span>
            <span className="text-[14px] tabular-nums" style={{ color: MUTE }}>
              {Math.min(weekly.quest.done, weekly.quest.goal)} de {weekly.quest.goal}
            </span>
          </div>
          <div className="mt-6">
            {weeklyXp !== null ? (
              <p className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[15px] font-semibold" style={{ background: GREEN_SOFT, color: GREEN }}>
                Superada · +{weeklyXp} <Coin size={14} />
              </p>
            ) : wDone ? (
              <button onClick={claim} className="ps-sel inline-flex items-center gap-1.5 rounded-full bg-white px-6 py-3 text-[15px] font-semibold text-[#070a17]">
                Reclamar +{weekly.reward} <Coin size={14} />
              </button>
            ) : (
              <p className="flex items-center gap-1.5 text-[15px]" style={{ color: MUTE }}>
                Premio: +{weekly.reward} <Coin size={14} /> · cuenta para el logro «Retador»
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
