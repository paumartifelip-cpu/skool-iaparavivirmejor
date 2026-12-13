"use client";

import { useEffect, useState, useTransition } from "react";
import Clock from "@/components/layout/Clock";
import { chooseViewMode } from "@/lib/courses/view-actions";
import { sounds } from "@/lib/core/fx";

type Side = "aventura" | "master";

/**
 * Pantalla partida: Aventura a un lado y Master al otro. El lado hacia el que vas crece un poco
 * (con el ratón, poco a poco según lo cerca que estés; con el dedo, al tocarlo). Un clic, o un segundo toque, elige.
 */
export default function ModeChooser({ name, avatar, chars }: { name: string; avatar: string | null; chars: { src: string; name: string }[] }) {
  // -1 = todo hacia Aventura, 1 = todo hacia Master, 0 = en el medio
  const [lean, setLean] = useState(0);
  const [pending, startTransition] = useTransition();
  const [picked, setPicked] = useState<Side | null>(null);
  const [touch, setTouch] = useState(false);

  const active: Side | null = lean < -0.15 ? "aventura" : lean > 0.15 ? "master" : null;
  useEffect(() => {
    if (active) sounds.pop();
  }, [active]);

  function follow(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || pending) return;
    const r = e.currentTarget.getBoundingClientRect();
    const wide = r.width >= 768;
    const t = wide ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height;
    setLean(Math.max(-1, Math.min(1, (t - 0.5) * 2.4)));
  }

  function choose(side: Side) {
    if (pending) return;
    // Con el dedo: el primer toque enseña el lado (crece) y el segundo lo elige
    if (touch && active !== side) {
      setLean(side === "aventura" ? -1 : 1);
      return;
    }
    setPicked(side);
    setLean(side === "aventura" ? -1.6 : 1.6);
    startTransition(() => chooseViewMode(side));
  }

  // Cuánto crece cada lado: de 0,8 a 1,2 (y algo más al elegir, como si abriera la puerta)
  const grow = (side: Side) => Math.max(0.35, 1 + (side === "aventura" ? -lean : lean) * 0.2);

  const half = (side: Side) => ({
    style: { flexGrow: grow(side) },
    onPointerDown: (e: React.PointerEvent) => setTouch(e.pointerType !== "mouse"),
    onFocus: () => setLean(side === "aventura" ? -1 : 1),
    onClick: () => choose(side),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") setLean(-1);
      if (e.key === "ArrowRight" || e.key === "ArrowDown") setLean(1);
    },
    disabled: pending,
    "aria-pressed": picked === side,
  });

  const dim = (side: Side) => (active && active !== side ? 0.55 : 1);

  return (
    <div
      className="mc-root fixed inset-0 flex flex-col overflow-hidden bg-black md:flex-row"
      onPointerMove={follow}
      onPointerLeave={(e) => e.pointerType === "mouse" && !pending && setLean(0)}
    >
      <style>{`
        .mc-half { transition: flex-grow .85s cubic-bezier(.22,1,.36,1); flex-basis: 0; min-width: 0; min-height: 0; }
        .mc-in-l { animation: mcInL .9s cubic-bezier(.22,1,.36,1) both; }
        .mc-in-r { animation: mcInR .9s cubic-bezier(.22,1,.36,1) .08s both; }
        .mc-fade { animation: mcFade .8s ease .55s both; }
        .mc-bob { animation: mcBob 5s ease-in-out infinite; }
        .mc-glow { animation: mcGlow 8s ease-in-out infinite alternate; }
        .mc-sheen { animation: mcSheen 7s ease-in-out 1.2s infinite; }
        .mc-silver { background: linear-gradient(120deg,#ffffff 0%,#c9d1dc 40%,#ffffff 60%,#aeb8c6 100%); background-size: 220% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: mcGold 7s ease-in-out infinite; }
        @keyframes mcInL { from { transform: translateX(-12%); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes mcInR { from { transform: translateX(12%); opacity: 0 } to { transform: none; opacity: 1 } }
        @media (max-width: 767px) {
          @keyframes mcInL { from { transform: translateY(-10%); opacity: 0 } to { transform: none; opacity: 1 } }
          @keyframes mcInR { from { transform: translateY(10%); opacity: 0 } to { transform: none; opacity: 1 } }
        }
        @keyframes mcFade { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
        @keyframes mcBob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-10px) } }
        @keyframes mcSheen { 0% { transform: translateX(0) skewX(-20deg) } 45%,100% { transform: translateX(450%) skewX(-20deg) } }
        @keyframes mcGold { 0%,100% { background-position: 0% 0 } 50% { background-position: 100% 0 } }
        @keyframes mcGlow { from { transform: translate(-6%, -4%) scale(1) } to { transform: translate(6%, 5%) scale(1.15) } }
        @media (prefers-reduced-motion: reduce) { .mc-half, .mc-in-l, .mc-in-r, .mc-fade, .mc-bob, .mc-glow, .mc-sheen, .mc-silver { animation: none !important; transition: none !important; } }
      `}</style>

      {/* ---------- AVENTURA ---------- */}
      <button
        type="button"
        {...half("aventura")}
        className="mc-half mc-in-l group relative flex items-end overflow-hidden bg-[#080b22] text-left text-white outline-none md:items-center"
      >
        <span aria-hidden className="mc-glow pointer-events-none absolute -left-1/4 -top-1/4 h-[90%] w-[90%] rounded-full bg-[radial-gradient(closest-side,rgba(64,93,255,.55),transparent)] blur-3xl" />
        <span aria-hidden className="mc-glow pointer-events-none absolute -bottom-1/3 -right-1/4 h-[90%] w-[90%] rounded-full bg-[radial-gradient(closest-side,rgba(168,85,247,.45),transparent)] blur-3xl [animation-delay:-4s]" />
        <span aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,.08)_1px,transparent_1px)] [background-size:26px_26px] [mask-image:radial-gradient(closest-side,#000,transparent)]" />
        <span className="relative z-10 block w-full px-6 pb-7 pt-16 transition-opacity duration-500 md:p-14 md:pb-20" style={{ opacity: dim("aventura") }}>
          {/* Los personajes, flotando como cartas */}
          <span
            aria-hidden
            className="mb-4 flex items-end gap-3 transition-transform duration-700 md:mb-8"
            style={{ transform: `translateX(${lean * -14}px) scale(${active === "aventura" ? 1.05 : 1})`, transformOrigin: "left bottom" }}
          >
            {chars.map((c, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={c.src}
                src={c.src}
                alt=""
                className="mc-bob h-[8vh] w-auto rounded-xl shadow-[0_18px_30px_-10px_rgba(0,0,0,.7)] ring-1 ring-white/20 md:h-[17vh]"
                style={{ animationDelay: `${i * -1.6}s`, marginBottom: i === 1 ? "2vh" : 0 }}
              />
            ))}
          </span>
          <span className="flex flex-wrap items-center gap-3">
            <span className="text-[12px] font-semibold uppercase tracking-[.28em] text-white/60">Aprende jugando</span>
            <span className="rounded-full bg-[#0a72ef] px-3 py-1 text-[12px] font-bold uppercase tracking-[.12em] text-white shadow-[0_8px_20px_-8px_rgba(10,114,239,.9)]">
              ★ Recomendado
            </span>
          </span>
          <span className="mt-2 block whitespace-nowrap text-[44px] font-semibold leading-none tracking-[-0.04em] md:text-[clamp(44px,5.6vw,80px)]">Aventura</span>
          <span className="mt-3 block max-w-[440px] text-[15px] leading-snug md:mt-4 text-white/75 md:text-[19px]">
            Cada lección te lleva más lejos: conquista países con tu equipo, colecciona personajes y gana premios.
          </span>
          <span className="mt-5 hidden flex-wrap gap-2 text-[13px] text-white/80 sm:flex">
            {["🗺️ Mapa por equipos", "🃏 Personajes", "🔥 Racha diaria", "🏆 Temporadas"].map((x) => (
              <span key={x} className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15 backdrop-blur">
                {x}
              </span>
            ))}
          </span>
          <span
            data-on={active === "aventura"}
            className="ps-sel mt-5 inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-white px-6 py-3 text-[16px] font-semibold text-[#0a0d1c] md:mt-7"
          >
            {picked === "aventura" ? "Entrando…" : "Empezar la Aventura"} <span aria-hidden>›</span>
          </span>
        </span>
      </button>

      {/* La línea que separa, con el brillo que sigue al lado elegido */}
      <span aria-hidden className="relative z-20 h-px w-full shrink-0 bg-[linear-gradient(180deg,transparent,rgba(255,255,255,.35),transparent)] md:h-full md:w-px" />

      {/* ---------- MASTER: negro y luz blanca, como la web de PS5 ---------- */}
      <button
        type="button"
        {...half("master")}
        className="mc-half mc-in-r group relative flex items-end overflow-hidden bg-[#030405] text-left text-white outline-none md:items-center"
      >
        <span aria-hidden className="mc-glow pointer-events-none absolute -right-1/4 -top-1/3 h-[95%] w-[95%] rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,.16),transparent)] blur-3xl" />
        <span aria-hidden className="mc-glow pointer-events-none absolute -bottom-1/2 left-0 h-[80%] w-[80%] rounded-full bg-[radial-gradient(closest-side,rgba(120,140,170,.18),transparent)] blur-3xl [animation-delay:-4s]" />
        <span aria-hidden className="mc-sheen pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 skew-x-[-20deg] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,.06),transparent)]" />
        <span className="relative z-10 block w-full px-6 pb-7 pt-16 transition-opacity duration-500 md:p-14 md:pb-20" style={{ opacity: dim("master") }}>
          <span className="block text-[12px] font-semibold uppercase tracking-[.28em] text-white/55">Programa profesional</span>
          <span className="mc-silver mt-2 block whitespace-nowrap text-[44px] font-semibold leading-none tracking-[-0.04em] md:text-[clamp(44px,5.6vw,80px)]">Master</span>
          <span className="mt-3 block max-w-[440px] text-[15px] leading-snug text-white/70 md:mt-4 md:text-[19px]">
            Formación en IA sin distracciones: plan de estudios ordenado, clases en directo y comunidad. A tu ritmo.
          </span>
          <span className="mt-5 hidden flex-wrap gap-2 text-[13px] text-white/75 sm:flex">
            {["Plan de estudios", "Clases en directo", "Certificados"].map((x) => (
              <span key={x} className="rounded-full bg-white/[.06] px-3 py-1 ring-1 ring-white/10">
                {x}
              </span>
            ))}
          </span>
          <span
            data-on={active === "master"}
            className="ps-sel mt-5 inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-white px-6 py-3 text-[16px] font-semibold text-[#030405] md:mt-7"
          >
            {picked === "master" ? "Entrando…" : "Entrar en Master"} <span aria-hidden>›</span>
          </span>
        </span>
      </button>

      {/* Arriba, como en la entrada: logo y nombre, la pregunta y la hora */}
      <header className="mc-fade pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-4 px-6 py-5 sm:px-10 sm:py-7">
        <span className="flex min-w-0 items-center gap-3">
          {avatar && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-white/15" />
          )}
          <span className="hidden truncate text-[16px] font-semibold text-white/85 sm:block">{name}</span>
        </span>
        <span className="text-center text-[15px] font-semibold text-white md:text-[17px]">¿Cómo quieres aprender?</span>
        <span className="hidden text-white/85 sm:block">
          <Clock />
        </span>
      </header>
      <div className="mc-fade pointer-events-none absolute inset-x-0 bottom-0 z-30 hidden justify-center p-5 md:flex">
        <p className="text-[13px] text-white/55">
          Puedes cambiarlo cuando quieras desde tu foto, arriba a la derecha.
        </p>
      </div>
    </div>
  );
}
