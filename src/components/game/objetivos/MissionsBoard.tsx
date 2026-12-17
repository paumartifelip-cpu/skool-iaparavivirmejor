"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import Coin from "@/components/rewards/coins/Coin";
import { claimWeekly, openChest } from "@/lib/core/client-actions";
import { coinFly, fireworks, haptic, sounds } from "@/lib/core/fx";
import { DAILY_CHEST } from "@/lib/rewards/earn-rules";
import type { DailyState, WeeklyState } from "@/lib/rewards/quests";

const INK = "#111827";
const MUTE = "#6b7280";
const LINE = "rgba(15, 23, 42, 0.09)";
const BLUE = "#0a84ff";
const GREEN = "#16a34a";
const GREEN_SOFT = "rgba(22, 163, 74, 0.12)";

/** Adónde hay que ir para hacer cada misión (el botón «Ir» del móvil). */
const IR: Record<string, string> = {
  leccion: "/classroom",
  lecciones2: "/classroom",
  test: "/classroom",
  comenta: "/community",
  likes: "/community",
  publica: "/community",
  "w-lecciones": "/classroom",
  "w-tests": "/classroom",
  "w-cromo": "/classroom",
  "w-comentarios": "/community",
  "w-ayuda": "/community",
};

function Bar({ done, goal }: { done: number; goal: number }) {
  return (
    <span className="block h-1.5 overflow-hidden rounded-full bg-black/[.08]">
      <span className="block h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, (done / goal) * 100)}%`, background: BLUE }} />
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

  function open(e?: { currentTarget: Element }) {
    const from = e?.currentTarget ?? null;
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
            coinFly(from, r.xp);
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
    <div className="space-y-12 max-sm:space-y-6">
      <section>
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-[20px] font-semibold tracking-[-0.015em] max-sm:!text-[17px] max-sm:font-normal" style={{ color: INK }}>
            Hoy
          </h2>
          <span className="text-[14px] tabular-nums" style={{ color: MUTE }}>
            {doneCount} de {daily.quests.length} hechas
          </span>
        </div>
        <div className="overflow-hidden rounded-[24px] bg-white shadow-[0_10px_30px_-16px_rgba(15,23,42,.12)] ring-1 ring-black/[.07]">
          <ol>
            {daily.quests.map((q, i) => {
              const ok = q.done >= q.goal;
              return (
                <li key={q.code} className="flex items-center gap-5 px-6 py-5 max-sm:gap-4 max-sm:px-4 max-sm:py-4" style={{ borderTop: i ? `1px solid ${LINE}` : undefined }}>
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[15px] font-semibold tabular-nums"
                    style={ok ? { background: GREEN_SOFT, color: GREEN } : { background: "#eef2f8", color: MUTE }}
                  >
                    {ok ? "✓" : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-semibold max-sm:font-normal" style={{ color: ok ? MUTE : INK }}>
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
                  {!ok && IR[q.code] && (
                    <Link href={IR[q.code]} className="grid min-h-11 shrink-0 place-items-center px-2 text-[16px] font-medium text-[#0a84ff] sm:hidden">
                      Ir
                    </Link>
                  )}
                  <span className="hidden shrink-0 text-[13px] font-semibold sm:block" style={{ color: ok ? GREEN : MUTE }}>
                    {ok ? "Hecha" : "Pendiente"}
                  </span>
                </li>
              );
            })}
          </ol>

          {/* El cofre sorpresa del día */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-6 max-sm:px-4 max-sm:py-4" style={{ borderTop: `1px solid ${LINE}`, background: chest !== null ? GREEN_SOFT : daily.complete ? "#fef7e0" : "#f8fafd" }}>
            <div className="min-w-0">
              <p className="text-[12px] font-bold uppercase tracking-[.18em] max-sm:hidden" style={{ color: MUTE }}>
                Cofre sorpresa del día
              </p>
              {chest !== null ? (
                <p className="mt-1 flex items-center gap-1.5 text-[22px] font-semibold" style={{ color: GREEN }}>
                  +{chest} <Coin size={18} /> <span className="text-[15px] font-medium" style={{ color: MUTE }}>· mañana hay misiones nuevas</span>
                </p>
              ) : (
                <p className="mt-1 text-[16px]" style={{ color: INK }}>
                  <span className="sm:hidden">{daily.complete ? "Tu cofre está listo." : `Haz las ${daily.quests.length} y ganas un cofre.`}</span>
                  <span className="max-sm:hidden">
                  {daily.complete ? "Misiones hechas. Ya puedes abrirlo." : `Haz las ${daily.quests.length} misiones para abrirlo: de ${DAILY_CHEST.min} a ${DAILY_CHEST.big} monedas.`}
                  </span>
                </p>
              )}
            </div>
            {chest === null && daily.complete && (
              <button onClick={open} disabled={opening} className={`ps-sel rounded-full bg-[#111827] max-sm:bg-[#0a84ff] px-6 py-3 text-[15px] max-sm:min-h-12 max-sm:w-full max-sm:!text-[17px] font-semibold text-white ${opening ? "chest-open" : "chest-ready"}`}>
                {opening ? "Abriendo…" : "Abrir el cofre"}
              </button>
            )}
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] max-sm:!text-[17px] max-sm:font-normal" style={{ color: INK }}>
            Esta semana
          </h2>
          <span className="text-[14px]" style={{ color: MUTE }}>
            Termina en {weekly.endsIn}
          </span>
        </div>
        <div className="rounded-[24px] bg-white p-6 max-sm:p-5 shadow-[0_10px_30px_-16px_rgba(15,23,42,.12)] ring-1 ring-black/[.07] sm:p-7">
          <p className="text-[22px] font-semibold leading-snug tracking-[-0.015em] max-sm:!text-[17px] max-sm:font-normal" style={{ color: INK }}>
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
          {!wDone && weeklyXp === null && IR[weekly.quest.code] && (
            <Link href={IR[weekly.quest.code]} className="mt-3 flex min-h-11 items-center text-[16px] font-medium text-[#0a84ff] sm:hidden">
              {IR[weekly.quest.code] === "/classroom" ? "Ir a los cursos" : "Ir a la comunidad"}
            </Link>
          )}
          <div className="mt-6 max-sm:mt-4">
            {weeklyXp !== null ? (
              <p className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[15px] font-semibold" style={{ background: GREEN_SOFT, color: GREEN }}>
                Superada · +{weeklyXp} <Coin size={14} />
              </p>
            ) : wDone ? (
              <button onClick={claim} className="ps-sel inline-flex items-center gap-1.5 rounded-full bg-[#111827] max-sm:bg-[#0a84ff] px-6 py-3 text-[15px] max-sm:min-h-12 max-sm:w-full max-sm:justify-center max-sm:!text-[17px] font-semibold text-white">
                Reclamar +{weekly.reward} <Coin size={14} />
              </button>
            ) : (
              <p className="flex items-center gap-1.5 text-[15px]" style={{ color: MUTE }}>
                Premio: +{weekly.reward} <Coin size={14} /> <span className="max-sm:hidden">· cuenta para el logro «Retador»</span>
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
