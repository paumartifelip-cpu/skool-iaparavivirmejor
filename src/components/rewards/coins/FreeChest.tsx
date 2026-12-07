"use client";

import Coin from "@/components/rewards/coins/Coin";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { openFreeChest } from "@/lib/core/client-actions";
import { fireworks, haptic, rain, sounds } from "@/lib/core/fx";

type Odds = {
  name: string;
  emoji: string;
  pct: number;
  min: number;
  max: number;
}[];
type Result = { coins: number; tier: string; emoji: string; rare: boolean };

function left(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h
    ? `${h} h ${String(m).padStart(2, "0")} min`
    : `${m} min ${String(s % 60).padStart(2, "0")} s`;
}

/** Cofre gratis cada 4 horas: tiembla, se abre y suelta monedas (a veces muchas). */
export default function FreeChest({
  serverNow,
  readyAt,
  odds,
  hours,
}: {
  serverNow: number;
  readyAt: string | null;
  odds: Odds;
  hours: number;
}) {
  const router = useRouter();
  const [next, setNext] = useState<number | null>(
    readyAt ? Date.parse(readyAt) : null,
  );
  const [now, setNow] = useState(serverNow); // la misma hora en el servidor y en el navegador al pintar
  const [phase, setPhase] = useState<"idle" | "shaking" | "open">("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [count, setCount] = useState(0);
  const [, start] = useTransition();

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const ready = next === null || next <= now;

  function open() {
    if (!ready || phase !== "idle") return;
    setPhase("shaking");
    sounds.drumroll(1.1);
    sounds.riser(1.1);
    haptic([10, 50, 10, 50, 10, 50]);
    start(async () => {
      try {
        const [r] = await Promise.all([
          openFreeChest(),
          new Promise((res) => setTimeout(res, 1150)),
        ]);
        setResult(r);
        setPhase("open");
        sounds.impact();
        if (r.coins >= 60) {
          sounds.legendary();
          rain(["coin", "coin", "💎", "✨"], 60, 3200);
          fireworks(10);
        } else if (r.rare) {
          sounds.coins();
          rain(["coin", "coin", "✨"], 35);
          fireworks(5);
        } else sounds.coins();
        haptic([30, 40, 60]);
        // Contador que sube de 0 a las monedas ganadas
        const t0 = performance.now();
        const step = (t: number) => {
          const p = Math.min(1, (t - t0) / 900);
          setCount(Math.round(r.coins * (1 - (1 - p) ** 3)));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        setNext(Date.now() + hours * 36e5);
        router.refresh();
      } catch (e) {
        setPhase("idle");
        alert((e as Error).message);
      }
    });
  }

  return (
    <section className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-[#fff8e1] to-[#ffe9b0] p-6">
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <button
          onClick={open}
          disabled={!ready || phase !== "idle"}
          aria-label="Abrir el cofre gratis"
          className={`grid h-28 w-28 shrink-0 place-items-center rounded-3xl text-[68px] transition ${
            ready && phase === "idle" ? "cursor-pointer hover:scale-105" : ""
          } ${!ready && phase === "idle" ? "opacity-50 grayscale" : ""}`}
        >
          <span
            className={
              ready && phase === "idle"
                ? "chest-ready"
                : phase === "shaking"
                  ? "chest-open"
                  : phase === "open"
                    ? "cr-stamp inline-block"
                    : ""
            }
          >
            {phase === "open" && result ? result.emoji : "🎁"}
          </span>
        </button>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          {phase === "open" && result ? (
            <>
              <p className="text-[14px] font-bold uppercase tracking-wider text-[#8a5a00]">
                {result.tier}
              </p>
              <p className="text-[40px] font-extrabold leading-tight text-[#5a3b00]">
                +{count} <Coin />
              </p>
              <p className="text-[14px] text-[#8a5a00]">
                El siguiente cofre estará listo en {left((next ?? now) - now)}.
              </p>
            </>
          ) : ready ? (
            <>
              <h2 className="text-[22px] font-bold text-[#5a3b00]">
                ¡Tu cofre gratis está listo!
              </h2>
              <p className="text-[15px] text-[#8a5a00]">
                Tócalo para abrirlo. Hay uno nuevo cada {hours} horas.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-[22px] font-bold text-[#5a3b00]">
                Cofre gratis
              </h2>
              <p className="text-[15px] text-[#8a5a00]">
                Se está cargando… listo en{" "}
                <b className="tabular-nums">{left((next ?? now) - now)}</b>
              </p>
            </>
          )}
          <ul className="mt-3 flex flex-wrap justify-center gap-1.5 text-[12px] sm:justify-start">
            {odds.map((o) => (
              <li
                key={o.name}
                className="rounded-full bg-white/70 px-2.5 py-1 text-[#5a3b00]"
                title={`${o.min}–${o.max} monedas`}
              >
                {o.emoji} {o.name.replace("Cofre ", "")} · {o.pct} %
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
