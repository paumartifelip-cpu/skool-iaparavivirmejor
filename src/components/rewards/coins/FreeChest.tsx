"use client";

import Bola, { type BolaName } from "@/components/ui/Bola";
import Coin from "@/components/rewards/coins/Coin";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { openFreeChest } from "@/lib/core/client-actions";
import { fireworks, haptic, rain, sounds } from "@/lib/core/fx";
import ChestReveal from "./ChestReveal";

type Prizes = readonly { kind: string; name: string; emoji: string }[];
type Result = Awaited<ReturnType<typeof openFreeChest>>;
const CHEST_EMOJI: Record<string, string> = { monedas: "🪙", ataque: "⚔️", protector: "🛡️", sobre: "🎁" };
/** Lo que sale del cofre, como bola de pelo (el sobre aún no tiene la suya). */
const CHEST_BOLA: Record<string, BolaName | undefined> = { monedas: "monedas", ataque: "batalla", protector: "defender" };
const CHEST_TITLE: Record<string, string> = { ataque: "Un ataque extra en el mapa, para hoy", protector: "Un protector de racha" };

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return { h: pad(h), m: pad(m), s: pad(sec), text: `${pad(h)}:${pad(m)}:${pad(sec)}` };
}

function left(ms: number) {
  return parts(ms).text;
}

/** Cofre 3D ilustrado en paleta cálida (madera, oro y brillo interior) a juego con el Huevo misterioso. */
function Chest3D({ open, ready }: { open: boolean; ready: boolean }) {
  return (
    <svg viewBox="0 0 220 200" className="h-[130px] w-[144px] max-sm:h-[92px] max-sm:w-[102px] drop-shadow-[0_14px_24px_rgba(90,50,10,.25)]" aria-hidden>
      <defs>
        <radialGradient id="c3-glow" cx="50%" cy="48%" r="48%">
          <stop offset="0%" stopColor="#ffe066" stopOpacity={open ? 0.85 : ready ? 0.5 : 0.15} />
          <stop offset="100%" stopColor="#ff9f0a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="c3-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d07a34" />
          <stop offset="55%" stopColor="#a95820" />
          <stop offset="100%" stopColor="#7a3b12" />
        </linearGradient>
        <linearGradient id="c3-lid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e89a4d" />
          <stop offset="65%" stopColor="#c46d2a" />
          <stop offset="100%" stopColor="#8c4516" />
        </linearGradient>
        <linearGradient id="c3-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff3b0" />
          <stop offset="45%" stopColor="#ffd43b" />
          <stop offset="100%" stopColor="#c97a00" />
        </linearGradient>
      </defs>

      {/* Halo cálido */}
      <circle cx="110" cy="100" r="88" fill="url(#c3-glow)" />
      {/* Sombra de contacto */}
      <ellipse cx="110" cy="174" rx="68" ry="12" fill="#4a280a" opacity="0.18" />

      {open ? (
        <g>
          {/* Tapa abierta inclinada hacia atrás */}
          <path d="M 42 78 C 44 40 72 28 110 28 C 148 28 176 40 178 78 Z" fill="url(#c3-lid)" stroke="#7a3b12" strokeWidth="2.5" />
          <path d="M 68 32 V 76 M 152 32 V 76" stroke="url(#c3-gold)" strokeWidth="10" strokeLinecap="round" />
          {/* Interior dorado + montón de monedas 3D */}
          <rect x="44" y="74" width="132" height="24" rx="8" fill="#54270a" />
          {[
            [74, 82], [92, 76], [110, 72], [128, 76], [146, 82],
            [84, 88], [102, 84], [120, 84], [136, 88],
          ].map(([cx, cy], i) => (
            <g key={i}>
              <ellipse cx={cx} cy={cy} rx="11" ry="8" fill="url(#c3-gold)" stroke="#b36b00" strokeWidth="1.5" />
              <ellipse cx={cx - 2} cy={cy - 2} rx="4" ry="2.2" fill="#fff9db" opacity="0.7" />
            </g>
          ))}
          {/* Destellos dorados */}
          {[
            [62, 42, 4], [158, 40, 4.5], [110, 18, 5], [40, 62, 3], [182, 60, 3.5],
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill="#ffe066" />
          ))}
        </g>
      ) : (
        <g>
          {/* Tapa redondeada cerrada */}
          <path d="M 38 96 C 38 56 68 42 110 42 C 152 42 182 56 182 96 Z" fill="url(#c3-lid)" stroke="#7a3b12" strokeWidth="2.5" />
          {/* Brillo especular en la tapa */}
          <path d="M 56 64 C 76 52 104 50 132 54" fill="none" stroke="#fff3db" strokeWidth="5" strokeLinecap="round" opacity="0.35" />
          {/* Bandas de latón dorado */}
          <path d="M 66 47 V 96 M 154 47 V 96" stroke="url(#c3-gold)" strokeWidth="11" />
          {/* Ranura luminosa entre tapa y caja */}
          <rect x="38" y="93" width="144" height="6" rx="3" fill={ready ? "#ffe066" : "#6b3310"} opacity={ready ? 0.95 : 0.6} />
        </g>
      )}

      {/* Cuerpo inferior del cofre */}
      <rect x="40" y="96" width="140" height="72" rx="16" fill="url(#c3-wood)" stroke="#6b3310" strokeWidth="2.5" />
      {/* Bandas doradas verticales */}
      <rect x="60.5" y="96" width="11" height="72" rx="2" fill="url(#c3-gold)" />
      <rect x="148.5" y="96" width="11" height="72" rx="2" fill="url(#c3-gold)" />
      {/* Borde dorado superior */}
      <rect x="38" y="95" width="144" height="10" rx="4" fill="url(#c3-gold)" stroke="#a86200" strokeWidth="1.5" />
      {/* Cerradura central gruesa */}
      <rect x="94" y="90" width="32" height="32" rx="9" fill="url(#c3-gold)" stroke="#9e5a00" strokeWidth="2" />
      <circle cx="110" cy="103" r="4.5" fill="#5c3008" />
      <path d="M 107.5 106 L 112.5 106 L 111.5 115 L 108.5 115 Z" fill="#5c3008" />
    </svg>
  );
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
  const remainingMs = Math.max(0, (next ?? now) - now);
  const totalMs = Math.max(1, hours * 36e5);
  const chargePct = ready ? 100 : Math.max(0, Math.min(100, ((totalMs - remainingMs) / totalMs) * 100));
  const clock = parts(remainingMs);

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
        if (r.kind === "sobre") {
          sounds.fanfare();
          rain(["🎁", "✨"], 30);
          setTimeout(() => fireworks(4), 400);
        } else if (r.kind === "monedas" || r.coins > 0) {
          sounds.coins();
          rain(["coin"], 40, 2500);
        } else {
          sounds.fanfare();
          rain(["✨"], 25);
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
    <section className={`relative overflow-hidden p-6 max-sm:p-5 ${clean ? "rounded-[24px] ring-1 ring-black/[.08] sm:p-8" : "rounded-2xl border border-line bg-gradient-to-br from-[#fff8e1] to-[#ffe9b0]"}`} style={clean ? { background: "linear-gradient(135deg,#fef7e0 0%,#fff 70%)" } : undefined}>
      <div className="flex flex-col items-center gap-5 max-sm:gap-3 sm:flex-row">
        <button
          onClick={open}
          disabled={!ready || phase !== "idle"}
          aria-label="Abrir el cofre gratis"
          className={`grid shrink-0 place-items-center rounded-3xl transition ${clean ? "h-[130px] w-[150px] max-sm:h-[92px]" : "h-28 w-28 text-[68px]"} ${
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
              phase === "open" && result && CHEST_BOLA[result.kind] ? (
                <Bola name={CHEST_BOLA[result.kind]!} size={130} className="max-sm:!h-[92px] max-sm:!w-[92px]" />
              ) : phase === "open" ? (
                <Chest3D open ready={ready} />
              ) : (
                <Bola name="cofre" size={130} className="max-sm:!h-[92px] max-sm:!w-[92px]" />
              )
            ) : phase === "open" && result ? (CHEST_EMOJI[result.kind] ?? "🎁") : "🎁"}
          </span>
        </button>
        <div className="min-w-0 flex-1 text-center max-sm:w-full sm:text-left">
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
                  <Link href="/juego/tienda" className="mt-2 inline-block rounded-full bg-[#5a3b00] px-4 py-2 text-[14px] font-semibold text-white max-sm:flex max-sm:min-h-12 max-sm:items-center max-sm:justify-center max-sm:!text-[17px]">
                    Abrirlo en la Tienda ›
                  </Link>
                </>
              ) : (
                <>
                  <p className="text-[14px] font-bold uppercase tracking-wider text-[#8a5a00]">{CHEST_EMOJI[result.kind]} ¡Premio!</p>
                  <p className="text-[22px] font-extrabold leading-tight text-[#5a3b00]">{CHEST_TITLE[result.kind]}</p>
                  {result.coins > 0 && (
                    <p className="text-[14px] text-[#8a5a00]">
                      Ya tenías los protectores que caben: te damos +{result.coins} <Coin size={13} />
                    </p>
                  )}
                </>
              )}
              <p className="mt-2 text-[14px] text-[#8a5a00]">
                El siguiente cofre estará listo en {left((next ?? now) - now)}.
              </p>
            </>
          ) : ready ? (
            <>
              <h2 className="text-[22px] font-bold text-[#5a3b00]">
                <span className="max-sm:hidden">¡Tu cofre gratis está listo!</span>
                <span className="sm:hidden">¡Está listo!</span>
              </h2>
              <button type="button" onClick={open} disabled={phase !== "idle"} className="mt-3 min-h-14 w-full rounded-full bg-[#5a3b00] px-5 text-[17px] font-bold text-white disabled:opacity-60 sm:hidden">
                {phase === "idle" ? "Abrir el cofre" : "Abriendo…"}
              </button>
              <p className="text-[15px] text-[#8a5a00] max-sm:mt-3">
                <span className="max-sm:hidden">Tócalo para abrirlo. </span>Hay uno nuevo cada {hours} horas.
              </p>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-between">
                <h2 className="text-[20px] font-bold text-[#5a3b00]"><span className="max-sm:hidden">Cargando cofre</span><span className="sm:hidden">Tu próximo cofre, en:</span></h2>
                <span className="text-[13px] font-bold tabular-nums text-[#8a5a00] max-sm:hidden">{Math.floor(chargePct)} %</span>
              </div>

              {/* Contador en directo con horas, minutos y segundos (tic, tic, tic) */}
              <div className="flex items-center justify-center gap-1.5 sm:justify-start" aria-live="off">
                {[
                  [clock.h, "h"],
                  [clock.m, "m"],
                  [clock.s, "s"],
                ].map(([val, unit], idx) => (
                  <div key={unit} className="flex items-center gap-1.5">
                    {idx > 0 && <span className="animate-pulse text-[20px] font-bold text-[#c97a00]" aria-hidden>:</span>}
                    <span className="inline-flex min-w-[54px] items-baseline justify-center gap-0.5 rounded-xl bg-white/90 px-2.5 py-1.5 shadow-sm ring-1 ring-[#d97706]/20">
                      <span
                        className={`text-[24px] font-extrabold leading-none tabular-nums tracking-tight ${idx === 2 ? "text-[#d97706]" : "text-[#5a3b00]"}`}
                      >
                        {val}
                      </span>
                      <span className="text-[11px] font-bold uppercase text-[#8a5a00]/70">{unit}</span>
                    </span>
                  </div>
                ))}
              </div>

              {/* Barra de carga que progresa segundo a segundo */}
              <div className="h-2.5 w-full max-w-[360px] overflow-hidden rounded-full bg-[#5a3b00]/10 max-sm:mx-auto">
                <div
                  className="h-full rounded-full transition-[width] duration-700 ease-linear"
                  style={{ width: `${chargePct}%`, background: "linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%)" }}
                />
              </div>
            </div>
          )}
          <ul className="mt-3 flex max-sm:hidden flex-wrap items-center justify-center gap-1.5 text-[12px] sm:justify-start">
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
