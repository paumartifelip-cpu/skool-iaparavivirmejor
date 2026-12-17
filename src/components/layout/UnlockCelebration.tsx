"use client";

import { EARN } from "@/lib/rewards/earn-rules";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { UnlockResult } from "@/lib/courses/actions";
import Cromo from "@/components/rewards/Cromo";
import ShareButtons from "@/components/ui/ShareButtons";
import { fireworks, haptic, rain, sounds } from "@/lib/core/fx";
import Bola from "@/components/ui/Bola";

/**
 * Apertura de un cromo nuevo, como abrir un sobre:
 * 1. intro: pantalla oscura y latido («¡Curso terminado!»).
 * 2. ready: el cromo aparece del revés, flotando; hay que tocarlo.
 * 3. charging: tiembla cada vez más con redoble y subida de tensión. Si es de plata u oro, empieza a brillar con su color (pista).
 * 4. spinning: varias vueltas con un «fiuuu» por vuelta.
 * 5. revealed: destello, onda, golpe, fanfarria y fuegos (más cuanto más raro).
 */

type Phase = "intro" | "ready" | "charging" | "spinning" | "revealed";

const AURA: Record<string, string> = {
  comun: "#7cc4ff",
  plata: "#e4ecf7",
  oro: "#ffc928",
};
const NEUTRAL = "#7b6cff";
const CONFETTI = [
  "#f2b524",
  "#469c63",
  "#0071e3",
  "#9b3cf0",
  "#ff4d6d",
  "#ffd166",
];

export default function UnlockCelebration({
  result,
  onClose,
}: {
  result: NonNullable<UnlockResult>;
  onClose: () => void;
}) {
  const { card, unlockedId } = result;
  // Todos los cromos son iguales (mismo marco blanco): la misma apertura para todos, sin Plata ni Oro.
  const oro = false as boolean;
  const plata = false as boolean;
  const aura = AURA.comun;

  const [phase, setPhase] = useState<Phase>("intro");
  const [hint, setHint] = useState("");
  const [glow, setGlow] = useState(NEUTRAL);
  const spinner = useRef<HTMLDivElement>(null);
  const shaker = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const alive = useRef(true);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  // Solo se muestra en el navegador (tras pulsar «Completar»), así que window existe
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const reduced =
    typeof window !== "undefined" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  function reveal() {
    if (!alive.current) return;
    setPhase("revealed");
    setHint("");
    setGlow(aura);
    sounds.impact();
    later(() => (oro ? sounds.legendary() : sounds.fanfare()), 140);
    if (oro || plata) later(sounds.shimmer, 520);
    haptic(oro ? [60, 40, 60, 40, 140] : [30, 50, 30, 50, 80]);
    fireworks(oro ? 12 : plata ? 9 : 7);
    if (oro) later(() => rain(["✨", "coin", "⭐", "coin"], 55, 3200), 250);
    else if (plata) later(() => rain(["✨", "💎"], 32), 250);
  }

  function spin() {
    if (!alive.current) return;
    setPhase("spinning");
    setHint("¡Ahí va!");
    const turns = oro ? 5 : 4;
    const dur = oro ? 2100 : 1700;
    sounds.spin(turns, dur / 1000);
    haptic([15, 60, 15, 60, 15]);
    const el = spinner.current;
    if (!el) return reveal();
    const anim = el.animate(
      [
        { transform: "rotateY(180deg) scale(1)" },
        {
          transform: `rotateY(${180 + (360 * turns - 180) * 0.55}deg) scale(1.22)`,
          offset: 0.45,
        },
        { transform: `rotateY(${360 * turns}deg) scale(1)` },
      ],
      { duration: dur, easing: "cubic-bezier(.3,.05,.2,1)", fill: "forwards" },
    );
    anim.onfinish = reveal;
  }

  function open() {
    if (phase !== "ready") return;
    setPhase("charging");
    setHint("¿Qué cromo será…?");
    const build = oro ? 2700 : plata ? 2200 : 1700;
    sounds.riser(build / 1000);
    sounds.drumroll(build / 1000);
    haptic(20);

    // Temblor que va a más
    const start = performance.now();
    const tick = (now: number) => {
      const el = shaker.current;
      if (!el || !alive.current) return;
      const p = Math.min(1, (now - start) / build);
      const amp = p * p * 10;
      el.style.transform =
        p < 1
          ? `translate(${(Math.random() - 0.5) * amp}px, ${(Math.random() - 0.5) * amp}px) rotate(${(Math.random() - 0.5) * amp * 0.7}deg) scale(${1 + p * 0.1})`
          : "";
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    // La pista: los de plata y oro empiezan a brillar con su color antes de girar
    if (oro || plata) {
      later(() => {
        setGlow(aura);
        setHint(
          oro ? "¡¿Qué es este brillo dorado?!" : "Espera… ¡esto brilla!",
        );
        sounds.shimmer();
        haptic([20, 40, 20]);
      }, build * 0.55);
    } else {
      later(() => setHint("¡Ya casi…!"), build * 0.6);
    }
    later(spin, build);
  }

  // Arranque: latido y el cromo aparece. Si el sistema pide menos movimiento, se muestra directamente.
  useEffect(() => {
    alive.current = true;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (reduced) {
      later(reveal, 0);
    } else {
      sounds.heartbeat();
      later(sounds.heartbeat, 800);
      later(() => {
        setPhase("ready");
        sounds.secret();
      }, 1500);
    }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const ts = timers.current;
    return () => {
      alive.current = false;
      ts.forEach(clearTimeout);
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mientras espera a que lo toques: latido cada poco y, si no lo tocas, se abre solo
  useEffect(() => {
    if (phase !== "ready") return;
    const beat = window.setInterval(() => {
      sounds.heartbeat();
      haptic(12);
    }, 1300);
    const auto = window.setTimeout(open, 12000);
    return () => {
      clearInterval(beat);
      clearTimeout(auto);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const revealed = phase === "revealed";
  const glowStrength = {
    intro: 0,
    ready: 0.45,
    charging: 0.85,
    spinning: 1,
    revealed: 1,
  }[phase];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nuevo cromo"
      className="cr-fade fixed inset-0 z-[70] overflow-y-auto overflow-x-hidden text-white"
      style={{
        background:
          "radial-gradient(circle at 50% 38%, #23264a 0%, #0b0c16 62%, #050509 100%)",
      }}
    >
      <button
        onClick={onClose}
        aria-label="Cerrar"
        className="absolute right-4 top-4 z-20 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-xl text-white/80 hover:bg-white/20"
      >
        ×
      </button>

      {/* Confeti al revelar */}
      {revealed && !reduced && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
          {Array.from({ length: oro ? 90 : 60 }, (_, i) => (
            <span
              key={i}
              className="confetti absolute top-[-20px] block h-3 w-2 rounded-sm"
              style={{
                left: `${(i * 37) % 100}%`,
                background:
                  oro && i % 2 ? "#ffd34d" : CONFETTI[i % CONFETTI.length],
                animationDelay: `${(i % 12) * 0.08}s`,
                animationDuration: `${2.2 + (i % 5) * 0.35}s`,
              }}
            />
          ))}
        </div>
      )}

      <div
        className={`flex min-h-full flex-col items-center justify-center gap-5 px-4 py-6 ${revealed ? "sm:flex-row sm:gap-14" : ""}`}
      >
        <div className="flex flex-col items-center gap-5">
          {/* Titular según el momento */}
          <div className="min-h-[56px] text-center">
            {phase === "intro" && (
              <div className="cr-rise">
                <p className="text-[13px] font-bold uppercase tracking-[.3em] text-white/50">
                  ¡Curso terminado!
                </p>
                <p className="mt-2 text-[24px] font-bold leading-tight sm:text-[28px]">
                  {card.courseTitle}
                </p>
              </div>
            )}
            {phase === "ready" && (
              <div className="cr-rise">
                <p className="text-[13px] font-bold uppercase tracking-[.3em] text-white/50">
                  Has ganado
                </p>
                <p className="mt-2 text-[26px] font-bold sm:text-[30px]">
                  Un cromo nuevo
                </p>
              </div>
            )}
            {(phase === "charging" || phase === "spinning") && (
              <p
                key={hint}
                className="cr-rise pt-4 text-[24px] font-bold sm:text-[28px]"
                style={{ color: glow === NEUTRAL ? "#fff" : aura }}
              >
                {hint}
              </p>
            )}
            {revealed && (
              <div className="cr-stamp inline-block">
                <span
                  className="inline-block rounded-full px-5 py-2 text-[15px] font-extrabold uppercase tracking-[.14em] shadow-lg sm:text-[17px]"
                  style={
                    oro
                      ? {
                          background:
                            "linear-gradient(135deg,#fff3b0,#f5c542 45%,#b8860b)",
                          color: "#4a3000",
                          boxShadow: "0 0 40px rgba(255,201,40,.6)",
                        }
                      : plata
                        ? {
                            background:
                              "linear-gradient(135deg,#ffffff,#c9d3df 50%,#8e9aab)",
                            color: "#26303b",
                            boxShadow: "0 0 34px rgba(228,236,247,.5)",
                          }
                        : { background: "rgba(255,255,255,.12)", color: "#fff" }
                  }
                >
                  {oro
                    ? "★ ¡Personaje de oro! ★"
                    : plata
                      ? "✦ ¡Personaje de plata! ✦"
                      : `✦ ¡Cromo nuevo para tu álbum! +${EARN.card} monedas ✦`}
                </span>
              </div>
            )}
          </div>

          {/* Escenario del cromo */}
          <div
            className={`relative ${
              revealed
                ? "w-[clamp(140px,calc((100dvh-560px)*0.714),64vw)] sm:w-[min(320px,calc((100dvh-150px)*0.714))]"
                : "w-[min(270px,64vw,calc((100dvh-250px)*0.714))]"
            } ${phase === "ready" ? "cursor-pointer" : ""}`}
            onClick={open}
            style={{ visibility: phase === "intro" ? "hidden" : "visible" }}
          >
            {/* Rayos de luz */}
            <div
              className="cr-rays pointer-events-none absolute left-1/2 top-1/2 -z-0 aspect-square w-[260%] -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-700"
              style={{
                background: `repeating-conic-gradient(from 0deg, ${glow}55 0deg 8deg, transparent 8deg 22deg)`,
                maskImage: "radial-gradient(circle, #000 18%, transparent 62%)",
                WebkitMaskImage:
                  "radial-gradient(circle, #000 18%, transparent 62%)",
                opacity: glowStrength,
              }}
            />
            {/* Aura */}
            <div
              className="pointer-events-none absolute -inset-[22%] rounded-full blur-2xl transition-all duration-700"
              style={{
                background: `radial-gradient(circle, ${glow} 0%, transparent 65%)`,
                opacity: glowStrength * 0.75,
                transform: `scale(${phase === "charging" ? 1.15 : 1})`,
              }}
            />
            {/* Onda al revelar */}
            {revealed && !reduced && (
              <div
                className="cr-ring pointer-events-none absolute inset-0 rounded-full border-[6px]"
                style={{ borderColor: aura, boxShadow: `0 0 40px ${aura}` }}
              />
            )}

            <div className={`relative ${phase === "intro" ? "" : "cr-appear"}`}>
              <div
                className={
                  phase === "ready" || phase === "charging" ? "cr-float" : ""
                }
              >
                <div ref={shaker}>
                  <div className="[perspective:1200px]">
                    <div
                      ref={spinner}
                      className="relative [transform-style:preserve-3d]"
                      style={{
                        transform:
                          revealed && reduced
                            ? "rotateY(0deg)"
                            : "rotateY(180deg)",
                      }}
                    >
                      <div className="[backface-visibility:hidden]">
                        <Cromo
                          size="lg"
                          interactive={revealed}
                          card={{ ...card, subtitle: card.courseTitle }}
                        />
                      </div>
                      {/* Reverso: igual para todos, para no destripar la rareza */}
                      <div
                        className="absolute inset-0 rounded-[18px] p-[9px] [backface-visibility:hidden] [transform:rotateY(180deg)]"
                        style={{
                          background: "linear-gradient(145deg,#3a3f63,#151726)",
                          boxShadow: `0 0 ${20 + glowStrength * 40}px ${glow}99`,
                        }}
                      >
                        <div
                          className="grid h-full place-items-center overflow-hidden rounded-[13px] border border-white/10"
                          style={{
                            background:
                              "repeating-linear-gradient(45deg, rgba(255,255,255,.035) 0 10px, transparent 10px 20px), radial-gradient(circle at 50% 40%, #4a4fb0, #171a3d 72%)",
                          }}
                        >
                          <div className="text-center">
                            <div className="cr-q text-[84px] font-black leading-none text-white/90">
                              ?
                            </div>
                            <div className="mt-3 text-[10px] font-bold tracking-[.32em] text-white/55">
                              IA PARA VIVIR MEJOR
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {phase === "ready" && (
            <button
              onClick={open}
              className="cr-pulse rounded-full bg-white px-6 py-3 text-[15px] font-bold text-[#151726] shadow-[0_0_30px_rgba(123,108,255,.6)]"
            >
              Toca el cromo para descubrirlo
            </button>
          )}
        </div>

        {revealed && (
          <div className="flex w-full max-w-[400px] flex-col items-center gap-4 text-center sm:items-start sm:text-left">
            <h3
              className="cr-rise text-[30px] font-extrabold leading-tight"
              style={{ animationDelay: ".25s" }}
            >
              {card.name}
            </h3>
            <p
              className="cr-rise text-white/70"
              style={{ animationDelay: ".4s" }}
            >
              Has terminado <b className="text-white">{card.courseTitle}</b>.
              ¡Ya es tuyo para siempre!
              {oro && (
                <span className="mt-1 block font-semibold text-[#ffd34d]">
                  Es de los cromos más raros del álbum.
                </span>
              )}
              {plata && (
                <span className="mt-1 block font-semibold text-[#e4ecf7]">
                  Es uno de los pocos cromos de plata.
                </span>
              )}
            </p>
            {result.reward && (
              <Link
                href="/juego/tienda"
                className="cr-rise group flex w-full items-center gap-3 rounded-[20px] bg-[linear-gradient(120deg,#1b2a55,#3b1d6e)] p-3.5 text-left ring-1 ring-white/15 transition hover:scale-[1.02] hover:shadow-[0_0_40px_-8px_rgba(123,47,247,.8)]"
                style={{ animationDelay: ".5s" }}
              >
                <span className="flex shrink-0 -space-x-3">
                  {Array.from({ length: Math.min(result.reward.packs, 5) }, (_, i) => (
                    <span
                      key={i}
                      className="cr-pack grid h-11 w-9 place-items-center rounded-[8px] bg-[linear-gradient(160deg,#7b6cff,#3b1d6e)] text-[16px] shadow-[0_4px_14px_rgba(0,0,0,.4)] ring-1 ring-white/30"
                      style={{ animationDelay: `${0.7 + i * 0.12}s` }}
                    >
                      <Bola name="o-sobre" size={30} />
                    </span>
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-bold">
                    +{result.reward.packs} {result.reward.packs === 1 ? "sobre" : "sobres"} para el juego
                    {result.reward.coins ? ` y +${result.reward.coins} monedas` : ""}
                  </span>
                  <span className="block text-[13px] text-white/60">
                    Curso de dificultad {result.reward.difficulty.toLowerCase()} · ábrelos en Mis personajes
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[13px] font-bold text-[#151726]">
                  Abrir
                </span>
              </Link>
            )}
            <div
              className="cr-rise flex flex-wrap justify-center gap-2 sm:justify-start"
              style={{ animationDelay: ".55s" }}
            >
              <Link
                href={`/certificado/${unlockedId}`}
                className="rounded-full bg-white px-4 py-2.5 text-sm font-bold text-[#151726]"
              >
                Ver mi certificado
              </Link>
              <Link
                href="/album"
                className="rounded-full border border-white/25 px-4 py-2.5 text-sm font-bold hover:bg-white/10"
              >
                Ver mi álbum
              </Link>
            </div>
            {origin && (
              <div
                className="cr-rise w-full text-ink"
                style={{ animationDelay: ".7s" }}
              >
                <ShareButtons
                  url={`${origin}/cromo/${unlockedId}`}
                  text={`¡He conseguido el cromo «${card.name}»! 🎴`}
                />
              </div>
            )}
            <button
              onClick={onClose}
              className="cr-rise text-sm text-white/50 underline hover:text-white"
              style={{ animationDelay: ".8s" }}
            >
              Seguir con el curso
            </button>
          </div>
        )}
      </div>

      {/* Destello blanco */}
      {revealed && !reduced && (
        <div className="cr-flash pointer-events-none fixed inset-0 z-30 bg-white" />
      )}
    </div>
  );
}
