"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Clock from "@/components/layout/Clock";
import { chooseViewMode } from "@/lib/courses/view-actions";
import { sounds } from "@/lib/core/fx";

type Side = "aventura" | "master";

/** Curva exponencial de entrada y salida: arranca suave, cruza rápido y frena suave («clac»). */
const EASE = "cubic-bezier(.87,0,.13,1)";
const DUR = "0.9s";

/** Pantalla ancha (lado a lado) o estrecha (arriba y abajo). */
function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia("(min-width: 768px)");
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 768px)").matches,
    () => true,
  );
}

/**
 * Pantalla partida: Aventura a un lado y Master al otro.
 * La línea del medio hace de barrera: el lado elegido no cambia hasta que la cruzas y la pasas un poco;
 * entonces salta al otro lado de golpe, con una curva exponencial. Solo se mueven la línea y los bloques enteros
 * (nada se recoloca), por eso va fluido. Un clic o un toque en un lado entra directamente.
 */
export default function ModeChooser({ name, avatar, chars }: { name: string; avatar: string | null; chars: { src: string; name: string }[] }) {
  const wide = useWide();
  const [active, setActive] = useState<Side | null>(null);
  const [picked, setPicked] = useState<Side | null>(null);
  const [error, setError] = useState(false);
  const pending = picked !== null;

  useEffect(() => {
    if (active) sounds.pop();
  }, [active]);

  // Dónde está la línea (en % desde la izquierda, o desde arriba en el móvil)
  const grow = wide ? 10 : 5;
  // En el móvil, Aventura tiene algo más de alto: lleva la cabecera encima y su botón tiene que verse entero
  const mid = wide ? 50 : 58;
  const d = picked ? (picked === "aventura" ? 100 : 0) : active === "aventura" ? mid + grow : active === "master" ? mid - grow : mid;

  function follow(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || picked) return;
    const pos = wide ? (e.clientX / window.innerWidth) * 100 : (e.clientY / window.innerHeight) * 100;
    const margin = 3; // lo que hay que pasar la línea para que cambie: la «barrera»
    if (active === null) {
      if (pos < mid - margin) setActive("aventura");
      else if (pos > mid + margin) setActive("master");
    } else if (active === "aventura" && pos > d + margin) setActive("master");
    else if (active === "master" && pos < d - margin) setActive("aventura");
  }

  // Un clic o un toque entra: se abre la puerta hacia ese lado y, en cuanto está guardado, a dentro
  async function choose(side: Side) {
    if (picked) return;
    setError(false);
    setActive(side);
    setPicked(side);
    try {
      const go = await chooseViewMode(side);
      window.location.assign(go);
    } catch {
      setPicked(null);
      setError(true);
    }
  }

  const layer = (side: Side) => ({
    type: "button" as const,
    onFocus: () => !picked && setActive(side),
    onClick: () => choose(side),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") setActive("aventura");
      if (e.key === "ArrowRight" || e.key === "ArrowDown") setActive("master");
    },
    disabled: pending,
    "aria-pressed": picked === side,
    style: {
      clipPath:
        side === "aventura"
          ? wide
            ? `inset(0 ${100 - d}% 0 0)`
            : `inset(0 0 ${100 - d}% 0)`
          : wide
            ? `inset(0 0 0 ${d}%)`
            : `inset(${d}% 0 0 0)`,
      transition: `clip-path ${DUR} ${EASE}`,
    },
  });

  // Cada bloque se desliza entero para quedar dentro de su lado (sin recolocar el texto)
  const unit = wide ? "vw" : "vh";
  const shift = (side: Side) => (side === "aventura" ? (d > 50 && (wide || picked) ? (d - 50) / 2 : 0) : d > 50 ? d - 50 : (d - 50) / 2);
  const block = (side: Side) => {
    const on = active === side || active === null;
    const s = Math.min(Math.max(shift(side), -50), 50);
    return {
      transform: wide ? `translateX(${s}${unit}) scale(${on ? 1 : 0.96})` : `translateY(${s}${unit}) scale(${on ? 1 : 0.96})`,
      opacity: on ? 1 : 0.4,
      transition: `transform ${DUR} ${EASE}, opacity .6s ease`,
      transformOrigin: side === "aventura" ? "left center" : "left center",
    };
  };
  // El ancho del texto cabe en el lado pequeño: así nunca se corta ni se recoloca
  const inner = wide ? "max-w-[min(520px,calc(40vw-6rem))]" : "max-w-[520px]";

  return (
    <>
    <MobileChooser name={name} chars={chars} picked={picked} error={error} onChoose={choose} />
    <div className="fixed inset-0 overflow-hidden bg-black max-md:hidden" onPointerMove={follow}>
      <style>{`
        .mc-in-l { animation: mcInL .9s ${EASE} both; }
        .mc-in-r { animation: mcInR .9s ${EASE} .08s both; }
        .mc-fade { animation: mcFade .8s ease .55s both; }
        .mc-bob { animation: mcBob 5s ease-in-out infinite; }
        .mc-glow { animation: mcGlow 8s ease-in-out infinite alternate; }
        .mc-sheen { animation: mcSheen 7s ease-in-out 1.2s infinite; }
        .mc-silver { background: linear-gradient(120deg,#ffffff 0%,#c9d1dc 40%,#ffffff 60%,#aeb8c6 100%); background-size: 220% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: mcSilver 7s ease-in-out infinite; }
        @keyframes mcInL { from { transform: translateX(-8%); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes mcInR { from { transform: translateX(8%); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes mcFade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes mcBob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-10px) } }
        @keyframes mcSheen { 0% { transform: translateX(0) skewX(-20deg) } 45%,100% { transform: translateX(450%) skewX(-20deg) } }
        @keyframes mcSilver { 0%,100% { background-position: 0% 0 } 50% { background-position: 100% 0 } }
        @keyframes mcGlow { from { transform: translate(-6%, -4%) scale(1) } to { transform: translate(6%, 5%) scale(1.15) } }
        @media (prefers-reduced-motion: reduce) { .mc-in-l, .mc-in-r, .mc-fade, .mc-bob, .mc-glow, .mc-sheen, .mc-silver { animation: none !important; } }
      `}</style>

      {/* ---------- AVENTURA ---------- */}
      <button {...layer("aventura")} className="group absolute inset-0 z-10 overflow-hidden bg-[#080b22] text-left text-white outline-none">
        <span aria-hidden className="mc-glow pointer-events-none absolute -left-[15%] -top-1/4 h-[90%] w-[60%] rounded-full bg-[radial-gradient(closest-side,rgba(64,93,255,.55),transparent)] blur-3xl" />
        <span aria-hidden className="mc-glow pointer-events-none absolute -bottom-1/3 left-[15%] h-[90%] w-[55%] rounded-full bg-[radial-gradient(closest-side,rgba(168,85,247,.45),transparent)] blur-3xl [animation-delay:-4s]" />
        <span aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,.08)_1px,transparent_1px)] [background-size:26px_26px] [mask-image:linear-gradient(90deg,#000,transparent_60%)]" />
        <span className="absolute left-0 top-0 flex h-1/2 w-full items-start px-6 pt-20 md:h-full md:w-1/2 md:items-center md:p-14 md:pb-20">
          <span className="mc-in-l block max-sm:w-full">
            <span className={`block ${inner}`} style={block("aventura")}>
              <span aria-hidden className="mb-3 flex items-end gap-3 max-md:[@media(max-height:820px)]:hidden md:mb-8">
                {chars.map((c, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={c.src}
                    src={c.src}
                    alt=""
                    className="mc-bob h-[8vh] w-auto rounded-xl shadow-[0_18px_30px_-10px_rgba(0,0,0,.7)] ring-1 ring-white/20 md:h-[15vh]"
                    style={{ animationDelay: `${i * -1.6}s`, marginBottom: i === 1 ? "2vh" : 0 }}
                  />
                ))}
              </span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="text-[12px] font-semibold uppercase tracking-[.08em] text-white/60 max-md:[@media(max-height:700px)]:hidden sm:tracking-[.28em]">Aprende jugando</span>
                <span className="rounded-full bg-[#0a72ef] px-2.5 py-0.5 text-[12px] font-bold uppercase tracking-[.02em] sm:px-3 sm:py-1 max-sm:normal-case sm:tracking-[.12em] text-white shadow-[0_8px_20px_-8px_rgba(10,114,239,.9)]">
                  ★ Recomendado
                </span>
              </span>
              <span className="mt-2 block whitespace-nowrap text-[44px] font-semibold leading-none tracking-[-0.04em] md:text-[clamp(44px,5.2vw,80px)]">Aventura</span>
              <span className="mt-2 block text-[15px] sm:mt-3 leading-snug text-white/75 md:mt-4 md:text-[18px]">
                <span className="hidden sm:inline">Cada lección te lleva más lejos: conquista</span>
                <span className="sm:hidden">Aprende jugando y gana premios.</span>
                <span className="hidden sm:inline"> países con tu equipo, colecciona personajes y gana premios.</span>
              </span>
              <span className="mt-5 hidden flex-wrap gap-2 text-[13px] text-white/80 sm:flex">
                {["🗺️ Mapa por equipos", "🃏 Personajes", "🔥 Racha diaria", "🏆 Temporadas"].map((x) => (
                  <span key={x} className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">
                    {x}
                  </span>
                ))}
              </span>
              <span
                data-on={active === "aventura"}
                className="ps-sel mt-4 inline-flex max-sm:min-h-[50px] max-sm:w-full max-sm:justify-center sm:mt-5 items-center gap-2 whitespace-nowrap rounded-full bg-white px-6 py-3 text-[16px] font-semibold text-[#0a0d1c] md:mt-7"
              >
                {picked === "aventura" ? "Entrando…" : "Empezar la Aventura"} <span aria-hidden>›</span>
              </span>
            </span>
          </span>
        </span>
      </button>

      {/* ---------- MASTER: negro y luz blanca, como la web de PS5 ---------- */}
      <button {...layer("master")} className="group absolute inset-0 z-10 overflow-hidden bg-[#030405] text-left text-white outline-none">
        <span aria-hidden className="mc-glow pointer-events-none absolute -right-[15%] -top-1/3 h-[95%] w-[60%] rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,.16),transparent)] blur-3xl" />
        <span aria-hidden className="mc-glow pointer-events-none absolute -bottom-1/2 right-[20%] h-[80%] w-[45%] rounded-full bg-[radial-gradient(closest-side,rgba(120,140,170,.18),transparent)] blur-3xl [animation-delay:-4s]" />
        <span aria-hidden className="mc-sheen pointer-events-none absolute inset-y-0 left-1/4 w-1/5 skew-x-[-20deg] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,.06),transparent)]" />
        <span className="absolute bottom-0 left-0 flex h-1/2 w-full items-start px-6 pt-8 md:left-1/2 md:top-0 md:h-full md:w-1/2 md:items-center md:p-14 md:pb-20">
          <span className="mc-in-r block max-sm:w-full">
            <span className={`block ${inner}`} style={block("master")}>
              <span className="block max-sm:hidden text-[12px] font-semibold uppercase tracking-[.28em] text-white/55">Programa profesional</span>
              <span className="mc-silver mt-2 block whitespace-nowrap text-[44px] font-semibold leading-none tracking-[-0.04em] md:text-[clamp(44px,5.2vw,80px)]">Master</span>
              <span className="mt-2 block text-[15px] sm:mt-3 leading-snug text-white/70 md:mt-4 md:text-[18px]">
                <span className="hidden sm:inline">Formación en IA sin distracciones: plan de estudios ordenado, clases en directo y comunidad. A tu ritmo.</span>
                <span className="sm:hidden">Solo las clases, sin juego.</span>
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
                className="ps-sel mt-4 inline-flex max-sm:min-h-[50px] max-sm:w-full max-sm:justify-center sm:mt-5 items-center gap-2 whitespace-nowrap rounded-full bg-white px-6 py-3 text-[16px] font-semibold text-[#030405] md:mt-7"
              >
                {picked === "master" ? "Entrando…" : "Entrar en Master"} <span aria-hidden>›</span>
              </span>
            </span>
          </span>
        </span>
      </button>

      {/* La línea que separa: se mueve con la misma curva */}
      <span
        aria-hidden
        className="pointer-events-none absolute z-20 bg-white/30"
        style={
          wide
            ? { top: 0, bottom: 0, width: 1, left: `${d}%`, transition: `left ${DUR} ${EASE}` }
            : { left: 0, right: 0, height: 1, top: `${d}%`, transition: `top ${DUR} ${EASE}` }
        }
      />

      {/* Arriba, como en la entrada: logo y nombre, la pregunta y la hora */}
      <header className="mc-fade pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-4 px-6 py-5 sm:px-10 sm:py-7">
        <span className="flex min-w-0 items-center gap-3">
          {avatar && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-white/15" />
          )}
          {/* La pregunta va junto al logo, dentro de un solo lado: en el centro la cortaba la línea del medio (Pau) */}
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-medium text-white/60">{name}</span>
            <span className="block text-[19px] font-semibold leading-tight text-white">¿Cómo quieres aprender?</span>
          </span>
        </span>
        <span className="hidden text-white/85 sm:block">
          <Clock />
        </span>
      </header>
      <div className="mc-fade pointer-events-none absolute inset-x-0 bottom-0 z-30 hidden justify-start px-10 py-6 md:flex">
        <p className="text-[13px] text-white/55">Puedes cambiarlo cuando quieras desde tu foto, arriba a la derecha.</p>
      </div>
      {error && (
        <div role="alert" className="pointer-events-none absolute inset-x-0 bottom-16 z-40 flex justify-center px-5">
          <p className="rounded-full bg-white px-5 py-2 text-[14px] font-semibold text-[#c62828] shadow-lg">No se ha podido guardar. Vuelve a intentarlo.</p>
        </div>
      )}
    </div>
    </>
  );
}

/**
 * Móvil (propuesta A, Pau 17-12-2026): dos tarjetas claras, una encima de otra. Tocas una, se marca
 * (círculo relleno y borde negro: forma, no solo color) y el botón de abajo dice a cuál entras.
 * En el ordenador sigue la pantalla partida con movimiento.
 */
function MobileChooser({
  name,
  chars,
  picked,
  error,
  onChoose,
}: {
  name: string;
  chars: { src: string; name: string }[];
  picked: Side | null;
  error: boolean;
  onChoose: (side: Side) => void;
}) {
  const [sel, setSel] = useState<Side>("aventura");
  const card = (side: Side) =>
    `relative w-full rounded-[24px] bg-white p-[18px] text-left transition duration-300 ${
      sel === side ? "shadow-[0_0_0_3px_#14161f,0_18px_40px_-22px_rgba(0,0,0,.5)]" : "shadow-[0_14px_34px_-22px_rgba(0,0,0,.35)]"
    }`;
  const radio = (side: Side) => (
    <span aria-hidden className={`h-6 w-6 shrink-0 rounded-full transition-all ${sel === side ? "border-[8px] border-[#14161f]" : "border-2 border-[#c7c7cc]"}`} />
  );
  const pick = (side: Side) => {
    if (side !== sel) sounds.pop();
    setSel(side);
  };
  return (
    <div className="flex min-h-screen flex-col bg-[#f2f2f6] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] text-[#14161f] md:hidden">
      <div className="flex items-center gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/app/logo-192.png" alt="" className="h-10 w-10 rounded-[11px]" />
        <b className="truncate text-[15px]">{name}</b>
      </div>
      <h1 className="mt-6 text-[30px] font-extrabold leading-[1.08] tracking-[-0.03em]">¿Cómo quieres aprender?</h1>
      <p className="mt-1.5 text-[16px] leading-snug text-[#4a5163]">Elige uno. Puedes cambiarlo cuando quieras.</p>

      <div role="radiogroup" aria-label="Cómo quieres aprender" className="mt-5 grid gap-3">
        <button type="button" role="radio" aria-checked={sel === "aventura"} onClick={() => pick("aventura")} className={card("aventura")}>
          <span className="flex items-start justify-between">
            <span aria-hidden className="flex items-end gap-2">
              {chars.map((c, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={c.src} src={c.src} alt="" className="h-[84px] w-16 rounded-xl object-cover shadow-[0_8px_18px_-10px_rgba(0,0,0,.5)]" style={{ marginBottom: i === 1 ? 8 : 0 }} />
              ))}
            </span>
            {radio("aventura")}
          </span>
          <span className="mt-3.5 inline-block rounded-full bg-[#ff6a1a] px-2.5 py-1 text-[12px] font-extrabold tracking-[.02em] text-white">★ RECOMENDADO</span>
          <span className="mt-2 block text-[26px] font-extrabold tracking-[-0.02em]">Aventura</span>
          <span className="mt-1 block text-[15px] leading-snug text-[#4a5163]">Aprendes jugando: cada lección te da puntos, personajes y países en el mapa.</span>
        </button>
        <button type="button" role="radio" aria-checked={sel === "master"} onClick={() => pick("master")} className={card("master")}>
          <span className="flex items-center justify-between">
            <span aria-hidden className="text-[34px]">📚</span>
            {radio("master")}
          </span>
          <span className="mt-2 block text-[26px] font-extrabold tracking-[-0.02em]">Master</span>
          <span className="mt-1 block text-[15px] leading-snug text-[#4a5163]">Solo las clases, sin juego. Ordenado y tranquilo.</span>
        </button>
      </div>

      {error && <p role="alert" className="mt-4 rounded-2xl bg-[#fdecec] px-4 py-3 text-[15px] font-semibold text-[#b91c1c]">No se ha podido guardar. Vuelve a intentarlo.</p>}
      <button
        type="button"
        disabled={picked !== null}
        onClick={() => onChoose(sel)}
        className="mt-5 min-h-[54px] w-full rounded-full bg-[#ff6a1a] py-4 text-[17px] font-bold text-white transition hover:bg-[#f25c0c] disabled:opacity-70"
      >
        {picked ? "Entrando…" : sel === "aventura" ? "Empezar la Aventura" : "Entrar en Master"}
      </button>
      <p className="mt-3 text-center text-[13px] text-[#6b7080]">Puedes cambiarlo cuando quieras desde tu foto, arriba a la derecha.</p>
    </div>
  );
}
