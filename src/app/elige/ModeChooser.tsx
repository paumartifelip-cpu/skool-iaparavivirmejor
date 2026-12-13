"use client";

import { useEffect, useState, useTransition } from "react";
import { chooseViewMode } from "@/lib/courses/view-actions";
import { sounds } from "@/lib/core/fx";

type Side = "aventura" | "master";

/**
 * Pantalla partida: Aventura a un lado y Master al otro. El lado hacia el que vas crece un poco
 * (con el ratón, poco a poco según lo cerca que estés; con el dedo, al tocarlo). Un clic, o un segundo toque, elige.
 */
export default function ModeChooser({ name, chars }: { name: string; chars: { src: string; name: string }[] }) {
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
        .mc-gold { background: linear-gradient(120deg,#9c7a3c 0%,#f6e3b0 30%,#c9a25a 50%,#fff1c9 70%,#9c7a3c 100%); background-size: 220% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: mcGold 6s ease-in-out infinite; }
        .mc-gold-outline { color: transparent; -webkit-text-stroke: 1px rgba(201,162,90,.22); }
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
        @media (prefers-reduced-motion: reduce) { .mc-half, .mc-in-l, .mc-in-r, .mc-fade, .mc-bob, .mc-glow, .mc-sheen, .mc-gold { animation: none !important; transition: none !important; } }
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
            <span className="rounded-full bg-[linear-gradient(135deg,#34c759,#0a8f3c)] px-3 py-1 text-[12px] font-bold uppercase tracking-[.12em] text-white shadow-[0_8px_20px_-8px_rgba(52,199,89,.9)]">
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
          <span className="mt-5 inline-flex items-center gap-2 whitespace-nowrap rounded-full md:mt-7 bg-white px-6 py-3 text-[16px] font-semibold text-[#0a0d1c] shadow-[0_18px_40px_-14px_rgba(80,110,255,.9)] transition group-hover:gap-3">
            {picked === "aventura" ? "Entrando…" : "Empezar la Aventura"} <span aria-hidden>›</span>
          </span>
        </span>
      </button>

      {/* La línea que separa, con el brillo que sigue al lado elegido */}
      <span aria-hidden className="relative z-20 h-px w-full shrink-0 bg-[linear-gradient(180deg,transparent,rgba(201,162,90,.6),transparent)] md:h-full md:w-px" />

      {/* ---------- MASTER: negro y oro ---------- */}
      <button
        type="button"
        {...half("master")}
        className="mc-half mc-in-r group relative flex items-end overflow-hidden bg-[#0b0a08] text-left text-[#f3ead7] outline-none md:items-center"
      >
        {/* Luz cálida, rejilla fina y un brillo dorado que cruza de vez en cuando */}
        <span aria-hidden className="mc-glow pointer-events-none absolute -right-1/4 -top-1/3 h-[90%] w-[90%] rounded-full bg-[radial-gradient(closest-side,rgba(201,162,90,.28),transparent)] blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(214,180,110,.07)_1px,transparent_1px),linear-gradient(90deg,rgba(214,180,110,.07)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_at_70%_40%,#000,transparent_70%)]" />
        <span aria-hidden className="mc-sheen pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 skew-x-[-20deg] bg-[linear-gradient(90deg,transparent,rgba(255,226,160,.12),transparent)]" />
        <span
          aria-hidden
          className="mc-gold-outline pointer-events-none absolute -right-[3%] top-1/2 select-none font-serif text-[46vh] leading-none transition-transform duration-700 md:text-[76vh]"
          style={{ transform: `translateY(-50%) translateX(${lean * -18}px)` }}
        >
          M
        </span>
        {/* Marco de oro fino, como una tarjeta de socio */}
        <span aria-hidden className="pointer-events-none absolute inset-4 rounded-[28px] border border-[#c9a25a]/25 md:inset-8" />
        <span className="relative z-10 block w-full px-6 pb-7 pt-16 transition-opacity duration-500 md:p-14 md:pb-20" style={{ opacity: dim("master") }}>
          <span className="block text-[12px] font-semibold uppercase tracking-[.32em] text-[#c9a25a]">Programa profesional</span>
          <span className="mc-gold mt-2 block whitespace-nowrap font-serif text-[50px] leading-none tracking-[-0.01em] md:text-[clamp(50px,6.2vw,90px)]">Master</span>
          <span className="mt-3 block max-w-[440px] text-[15px] leading-snug md:mt-4 text-[#f3ead7]/70 md:text-[19px]">
            Formación en IA sin distracciones: plan de estudios ordenado, clases en directo y comunidad. A tu ritmo.
          </span>
          <span className="mt-5 hidden flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-semibold uppercase tracking-[.2em] text-[#f3ead7]/60 sm:flex">
            <span>Plan de estudios</span>
            <span className="h-1 w-1 rounded-full bg-[#c9a25a]" />
            <span>Directos</span>
            <span className="h-1 w-1 rounded-full bg-[#c9a25a]" />
            <span>Certificados</span>
          </span>
          <span className="mt-5 inline-flex items-center gap-2 whitespace-nowrap rounded-full md:mt-7 bg-[linear-gradient(135deg,#f1d79a,#c9a25a_55%,#9c7a3c)] px-6 py-3 text-[16px] font-semibold text-[#0b0a08] shadow-[0_18px_40px_-14px_rgba(201,162,90,.8)] transition group-hover:gap-3">
            {picked === "master" ? "Entrando…" : "Entrar en Master"} <span aria-hidden>›</span>
          </span>
        </span>
      </button>

      {/* Arriba, la pregunta; abajo, que se puede cambiar */}
      <div className="mc-fade pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-center p-4 md:p-6">
        <div className="rounded-full bg-white/85 px-5 py-2 text-center text-[14px] font-semibold text-[#16140f] shadow-[0_10px_30px_-12px_rgba(0,0,0,.45)] ring-1 ring-black/5 backdrop-blur md:text-[15px]">
          {name} · ¿Cómo quieres aprender?
        </div>
      </div>
      <div className="mc-fade pointer-events-none absolute inset-x-0 bottom-0 z-30 hidden justify-center p-5 md:flex">
        <p className="rounded-full bg-black/45 px-4 py-1.5 text-[13px] text-white/85 backdrop-blur">
          Puedes cambiarlo cuando quieras desde tu foto, arriba a la derecha.
        </p>
      </div>
    </div>
  );
}
