"use client";

import Coin from "@/components/rewards/coins/Coin";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { openFreeChest } from "@/lib/core/client-actions";
import { fireworks, haptic, rain, sounds } from "@/lib/core/fx";
import ChestReveal, { Chest } from "./ChestReveal";

type Prizes = readonly { kind: string; name: string; emoji: string }[];
type Result = Awaited<ReturnType<typeof openFreeChest>>;
const TIER_NAME: Record<string, string> = { comun: "Normal", plata: "Plata", oro: "Oro" };

function left(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h
    ? `${h} h ${String(m).padStart(2, "0")} min`
    : `${m} min ${String(s % 60).padStart(2, "0")} s`;
}

/** Cofre gratis cada 4 horas: tiembla, se abre y suelta monedas, un sobre o un personaje. */
export default function FreeChest({
  serverNow,
  readyAt,
  prizes,
  hours,
  clean = false,
}: {
  serverNow: number;
  readyAt: string | null;
  prizes: Prizes;
  hours: number;
  /** En claro y sin iconos (página de Objetivos): dibujo del cofre en vez del emoji. */
  clean?: boolean;
}) {
  const router = useRouter();
  const [next, setNext] = useState<number | null>(
    readyAt ? Date.parse(readyAt) : null,
  );
  const [now, setNow] = useState(serverNow); // la misma hora en el servidor y en el navegador al pintar
  const [phase, setPhase] = useState<"idle" | "shaking" | "open">("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [count, setCount] = useState(0);
  const [show, setShow] = useState(false); // la animación a pantalla completa
  const [, start] = useTransition();

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const ready = next === null || next <= now;

  function open() {
    if (!ready || phase !== "idle") return;
    setPhase("shaking");
    setShow(true);
    sounds.drumroll(1.9);
    sounds.riser(1.9);
    haptic([10, 50, 10, 50, 10, 50]);
    start(async () => {
      try {
        const [r] = await Promise.all([
          openFreeChest(),
          new Promise((res) => setTimeout(res, 2000)),
        ]);
        setResult(r);
        setPhase("open");
        sounds.impact();
        if (r.kind === "personaje") {
          sounds.legendary();
          rain(["✨", "⭐", "coin"], 50, 3000);
          setTimeout(() => fireworks(8), 400);
        } else if (r.kind === "sobre") {
          sounds.fanfare();
          rain(["🎁", "✨"], 30);
          setTimeout(() => fireworks(4), 400);
        } else {
          sounds.coins();
          rain(["coin"], 40, 2500);
        }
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
        setShow(false);
        alert((e as Error).message);
      }
    });
  }

  return (
    <>
    {show && <ChestReveal prize={phase === "open" ? result : null} next={left((next ?? now) - now)} onClose={() => setShow(false)} />}
    <section className={`relative overflow-hidden p-6 ${clean ? "rounded-[24px] ring-1 ring-black/[.08] sm:p-8" : "rounded-2xl border border-line bg-gradient-to-br from-[#fff8e1] to-[#ffe9b0]"}`} style={clean ? { background: "linear-gradient(135deg,#fef7e0 0%,#fff 70%)" } : undefined}>
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <button
          onClick={open}
          disabled={!ready || phase !== "idle"}
          aria-label="Abrir el cofre gratis"
          className={`grid shrink-0 place-items-center rounded-3xl transition ${clean ? "h-[130px] w-[150px]" : "h-28 w-28 text-[68px]"} ${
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
            {clean ? (
              <span className="block h-[115px] w-[135px]">
                <span className="block origin-top-left scale-50">
                  <Chest open={false} color="#ffd60a" />
                </span>
              </span>
            ) : phase === "open" && result ? (result.kind === "monedas" ? "🪙" : result.kind === "sobre" ? "🎁" : "🃏") : "🎁"}
          </span>
        </button>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          {phase === "open" && result ? (
            <>
              {result.kind === "monedas" ? (
                <>
                  <p className="text-[14px] font-bold uppercase tracking-wider text-[#8a5a00]">Monedas</p>
                  <p className="text-[40px] font-extrabold leading-tight text-[#5a3b00]">
                    +{count} <Coin />
                  </p>
                </>
              ) : result.kind === "sobre" ? (
                <>
                  <p className="text-[14px] font-bold uppercase tracking-wider text-[#8a5a00]">¡Un sobre!</p>
                  <p className="text-[22px] font-extrabold leading-tight text-[#5a3b00]">Trae un personaje del juego</p>
                  <Link href="/juego/personajes" className="mt-2 inline-block rounded-full bg-[#5a3b00] px-4 py-2 text-[14px] font-semibold text-white">
                    Abrirlo en Mis personajes ›
                  </Link>
                </>
              ) : result.card ? (
                <div className="flex items-center justify-center gap-4 sm:justify-start">
                  {result.card.image && (
                    <span className="relative block aspect-[3/4] w-[72px] shrink-0 overflow-hidden rounded-[12px] shadow-md">
                      <Image src={result.card.image} alt="" fill sizes="72px" unoptimized className="object-cover" />
                    </span>
                  )}
                  <span className="min-w-0 text-left">
                    <span className="block text-[14px] font-bold uppercase tracking-wider text-[#8a5a00]">
                      {result.card.repeat ? "Ya lo tenías" : "¡Un personaje nuevo!"} · {TIER_NAME[result.card.tier] ?? ""}
                    </span>
                    <span className="block text-[24px] font-extrabold leading-tight text-[#5a3b00]">{result.card.name}</span>
                    <span className="block text-[14px] text-[#8a5a00]">
                      {result.card.repeat ? (
                        <>
                          Te da +{result.coins} <Coin size={13} />
                        </>
                      ) : (
                        <>
                          <b>{result.card.ability}</b>: {result.card.text}
                        </>
                      )}
                    </span>
                  </span>
                </div>
              ) : null}
              <p className="mt-2 text-[14px] text-[#8a5a00]">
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
          <ul className="mt-3 flex flex-wrap items-center justify-center gap-1.5 text-[12px] sm:justify-start">
            <li className="text-[#8a5a00]">Puede salir:</li>
            {prizes.map((o) => (
              <li key={o.kind} className="rounded-full bg-white/70 px-2.5 py-1 text-[#5a3b00]">
                {clean ? o.name : `${o.emoji} ${o.name}`}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
    </>
  );
}
