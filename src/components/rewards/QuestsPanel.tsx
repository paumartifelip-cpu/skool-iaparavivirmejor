"use client";

import { DAILY_CHEST } from "@/lib/rewards/earn-rules";
import Coin from "@/components/rewards/coins/Coin";
import { useState, useTransition } from "react";
import { claimWeekly, openChest } from "@/lib/core/client-actions";
import { fireworks, haptic, rain, sounds } from "@/lib/core/fx";
import type { DailyState, WeeklyState } from "@/lib/rewards/quests";

const COLORS = ["#f2b524", "#469c63", "#0071e3", "#9b3cf0", "#ff4d6d", "#ffd166"];

function Burst() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 28 }, (_, k) => (
        <span
          key={k}
          className="confetti absolute top-[-12px] block h-2.5 w-1.5 rounded-sm"
          style={{ left: `${(k * 37) % 100}%`, background: COLORS[k % 6], animationDelay: `${(k % 7) * 0.06}s`, animationDuration: `${1.4 + (k % 4) * 0.25}s` }}
        />
      ))}
    </div>
  );
}

function Bar({ done, goal, color }: { done: number; goal: number; color: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-[#ececf0]">
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(done / goal) * 100}%`, background: color }} />
    </div>
  );
}

/** Misiones del día + cofre y reto de la semana. `compact` = una columna (barra lateral). */
export default function QuestsPanel({ daily, weekly, compact }: { daily: DailyState; weekly: WeeklyState; compact?: boolean }) {
  const [chest, setChest] = useState<number | null>(daily.claimedXp);
  const [opening, setOpening] = useState(false);
  const [weeklyXp, setWeeklyXp] = useState<number | null>(weekly.claimedXp);
  const [burst, setBurst] = useState<"d" | "w" | null>(null);
  const [, start] = useTransition();
  const doneCount = daily.quests.filter((q) => q.done >= q.goal).length;
  const wDone = weekly.quest.done >= weekly.quest.goal;

  function open() {
    setOpening(true);
    start(async () => {
      try {
        const r = await openChest();
        haptic([8, 60, 8, 60, 8]); // el cofre «tiembla»
        await new Promise((res) => setTimeout(res, 900)); // que se vea la animación
        setChest(r.xp);
        setBurst("d");
        if (!r.already) {
          // Premio gordo (20 o 40 XP): lluvia de monedas y fuegos artificiales.
          if (r.xp >= 20) {
            sounds.coins();
            rain(["coin", "💎", "✨", "coin"], 45, 2600);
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
        setBurst("w");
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
    <div className={`grid gap-4 ${compact ? "" : "md:grid-cols-[1.4fr_1fr]"}`}>
      {/* Misiones diarias */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-white p-5">
        {burst === "d" && <Burst />}
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold">🎯 Misiones de hoy</h3>
          <span className="text-[13px] text-mute">{doneCount}/3</span>
        </div>
        <ul className="space-y-3">
          {daily.quests.map((q) => {
            const ok = q.done >= q.goal;
            return (
              <li key={q.code} className="flex items-center gap-3">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg ${ok ? "bg-[#e7f7ec]" : "bg-page"}`}>{ok ? "✅" : q.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className={`text-[14px] ${ok ? "text-mute line-through" : "font-medium"}`}>{q.text}</div>
                  {q.goal > 1 && !ok && (
                    <div className="mt-1 flex items-center gap-2">
                      <div className="flex-1">
                        <Bar done={q.done} goal={q.goal} color="#0071e3" />
                      </div>
                      <span className="text-[11px] text-mute">
                        {q.done}/{q.goal}
                      </span>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#fff6dc] to-[#fdebd3] p-3">
          <span className={`text-4xl ${opening ? "chest-open" : chest === null && daily.complete ? "chest-ready" : ""} ${chest === null && !daily.complete ? "grayscale opacity-60" : ""}`}>
            {chest !== null ? "🎉" : "🎁"}
          </span>
          <div className="min-w-0 flex-1 text-[13px] leading-snug">
            {chest !== null ? (
              <>
                <b className="text-[15px]">+{chest} <Coin /></b> {chest >= 20 ? "¡Premio gordo! 🤑" : "¡Cofre abierto!"}
                <div className="text-mute">Mañana tendrás misiones nuevas.</div>
              </>
            ) : daily.complete ? (
              <b>¡Misiones completadas! Abre tu cofre sorpresa.</b>
            ) : (
              <>
                <b>Cofre sorpresa</b>
                <div className="text-mute">Completa las 3 misiones para abrirlo ({DAILY_CHEST.min}–{DAILY_CHEST.big} monedas).</div>
              </>
            )}
          </div>
          {chest === null && daily.complete && (
            <button onClick={open} disabled={opening} className="rounded-lg bg-[#f2b524] px-4 py-2 text-[14px] font-bold text-white shadow hover:brightness-105">
              {opening ? "…" : "Abrir"}
            </button>
          )}
        </div>
      </section>

      {/* Reto semanal */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-[#f3f0ff] to-white p-5">
        {burst === "w" && <Burst />}
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold">🏁 Misión de la semana</h3>
          <span className="text-[12px] text-mute">Termina en {weekly.endsIn}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-4xl">{weekly.quest.emoji}</span>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-bold leading-snug">{weekly.quest.text}</div>
            <div className="mt-2 flex items-center gap-2">
              <div className="flex-1">
                <Bar done={weekly.quest.done} goal={weekly.quest.goal} color="#7c5cff" />
              </div>
              <span className="text-[12px] font-medium text-mute">
                {weekly.quest.done}/{weekly.quest.goal}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-4">
          {weeklyXp !== null ? (
            <div className="rounded-lg bg-[#e7f7ec] px-3 py-2 text-center text-[14px] font-bold text-[#166534]">✓ Reto superado · +{weeklyXp} <Coin /></div>
          ) : wDone ? (
            <button onClick={claim} className="chest-ready w-full rounded-lg bg-[#7c5cff] py-2.5 text-[14px] font-bold text-white hover:brightness-110">
              Reclamar +{weekly.reward} <Coin />
            </button>
          ) : (
            <div className="text-center text-[13px] text-mute">Premio: +{weekly.reward} <Coin /> y cuenta para el logro «Retador»</div>
          )}
        </div>
      </section>
    </div>
  );
}
