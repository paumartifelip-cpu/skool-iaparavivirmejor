"use client";

import { useRef } from "react";
import { RARITY } from "@/lib/rewards/rarity";

export { RARITY };

export type CromoData = {
  name: string;
  image: string | null;
  focus: number;
  rarity: string;
  number?: number;
  subtitle?: string | null;
  holo?: boolean; // holográfico: terminó el curso y aprobó todos sus tests
  level?: number; // nivel del cromo (1–5), se sube con copias de los sobres
};

/**
 * Cromo coleccionable. `interactive` activa la inclinación 3D y el brillo que siguen al ratón.
 * `size` ajusta el tamaño del texto.
 */
export default function Cromo({
  card,
  locked = false,
  interactive = true,
  size = "md",
}: {
  card: CromoData;
  locked?: boolean;
  interactive?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const el = useRef<HTMLDivElement>(null);
  const r = RARITY[card.rarity] ?? RARITY.comun;
  const holo = !locked && !!card.holo;
  const metal = !locked && r.shine; // plata y oro: destello que recorre el marco

  function move(e: React.PointerEvent) {
    if (!interactive || !el.current) return;
    const b = el.current.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width;
    const y = (e.clientY - b.top) / b.height;
    el.current.style.setProperty("--rx", `${(0.5 - y) * 14}deg`);
    el.current.style.setProperty("--ry", `${(x - 0.5) * 18}deg`);
    el.current.style.setProperty("--mx", `${x * 100}%`);
    el.current.style.setProperty("--my", `${y * 100}%`);
  }
  function leave() {
    if (!el.current) return;
    el.current.style.setProperty("--rx", "0deg");
    el.current.style.setProperty("--ry", "0deg");
    el.current.style.setProperty("--mx", "50%");
    el.current.style.setProperty("--my", "50%");
  }

  const t = {
    sm: {
      num: "text-[10px]",
      name: "text-[13px]",
      sub: "text-[10px]",
      pad: "p-[5px]",
      lock: "h-7 w-7",
    },
    md: {
      num: "text-[11px]",
      name: "text-[15px]",
      sub: "text-[11px]",
      pad: "p-[6px]",
      lock: "h-9 w-9",
    },
    lg: {
      num: "text-[13px]",
      name: "text-[24px]",
      sub: "text-[14px]",
      pad: "p-[9px]",
      lock: "h-14 w-14",
    },
  }[size];

  return (
    <div className="[perspective:900px]">
      <div
        ref={el}
        onPointerMove={move}
        onPointerLeave={leave}
        className={`cromo relative aspect-[5/7] w-full rounded-[18px] ${t.pad} transition-transform duration-200 ease-out ${metal ? "cromo-shine" : ""} ${holo ? "cromo-holo" : ""}`}
        style={{
          background: locked
            ? "linear-gradient(145deg,#d9dde2,#bfc5cc)"
            : r.frame,
          transform: "rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))",
          boxShadow: locked
            ? "0 2px 8px rgba(0,0,0,.08)"
            : holo
              ? `0 6px 22px ${r.glow}, 0 0 28px rgba(140,200,255,.45), 0 0 44px rgba(255,140,220,.3)`
              : `0 6px 20px ${r.glow}`,
        }}
      >
        <div className="relative h-full w-full overflow-hidden rounded-[13px] bg-[#111]">
          {card.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img loading="lazy" decoding="async"
              src={card.image}
              alt=""
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover"
              style={{
                objectPosition: `${card.focus}% 35%`,
                filter: locked
                  ? "grayscale(.55) blur(7px) brightness(.7)"
                  : undefined,
                transform: locked ? "scale(1.15)" : undefined,
              }}
            />
          )}

          {/* Brillo holográfico (premio por aprobar los tests): arcoíris que sigue al ratón */}
          {holo && (
            <div
              className="pointer-events-none absolute inset-0 mix-blend-color-dodge"
              style={{
                background:
                  "radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.5), transparent 42%), linear-gradient(115deg, transparent 18%, rgba(255,120,200,.32) 32%, rgba(255,230,120,.3) 42%, rgba(120,255,200,.28) 52%, rgba(120,190,255,.32) 62%, rgba(200,140,255,.3) 72%, transparent 84%)",
                backgroundSize: "100% 100%, 260% 260%",
                backgroundPosition: "center, var(--mx,50%) var(--my,50%)",
                opacity: 0.55,
              }}
            />
          )}
          {/* Plata y oro: un reflejo suave que sigue al ratón, sin cambiar los colores */}
          {metal && !holo && (
            <div
              className="pointer-events-none absolute inset-0 mix-blend-soft-light"
              style={{
                background:
                  "radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.55), transparent 45%)",
                opacity: 0.7,
              }}
            />
          )}

          {/* Número y rareza */}
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-2">
            <div className="flex items-center gap-1">
              {card.number !== undefined && (
                <span
                  className={`rounded-full bg-black/55 px-2 py-0.5 font-bold tracking-wide text-white backdrop-blur ${t.num}`}
                >
                  #{String(card.number).padStart(2, "0")}
                </span>
              )}
              {!locked && card.level !== undefined && card.level > 1 && (
                <span
                  className={`rounded-full bg-[linear-gradient(135deg,#fff4b0,#ffcd2e_50%,#e09a00)] px-2 py-0.5 font-extrabold tracking-wide text-[#4a3000] shadow ${t.num}`}
                  title={`Nivel ${card.level}`}
                >
                  Nv {card.level}
                </span>
              )}
            </div>
            {holo && (
              <span
                className={`rounded-full bg-[linear-gradient(90deg,#ffb3e6,#fff1a8,#b3ffe0,#b3dcff,#e0b3ff)] px-2 py-0.5 font-extrabold tracking-wide text-[#3b2a55] shadow ${t.num}`}
              >
                ✦ HOLO
              </span>
            )}
            {!locked && (
              <span
                className={`flex gap-0.5 rounded-full bg-black/55 px-2 py-0.5 text-white backdrop-blur ${t.num}`}
                title={r.label}
                style={
                  r.shine
                    ? {
                        background: r.frame,
                        color: card.rarity === "oro" ? "#5a3b00" : "#2b323b",
                        fontWeight: 800,
                      }
                    : undefined
                }
              >
                {r.shine ? r.label.toUpperCase() : "✦"}
              </span>
            )}
          </div>

          {locked && (
            <div className="absolute inset-0 grid place-items-center">
              <div className="flex flex-col items-center gap-1 text-white/90">
                <svg
                  viewBox="0 0 24 24"
                  className={t.lock}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <rect x="5" y="11" width="14" height="9" rx="2" />
                  <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                </svg>
                <span className={`font-bold ${t.name}`}>?</span>
              </div>
            </div>
          )}

          {/* Placa con el nombre */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-3 pb-3 pt-10">
            <div
              className={`line-clamp-2 font-bold leading-tight text-white ${t.name}`}
            >
              {locked ? "???" : card.name}
            </div>
            {card.subtitle && (
              <div className={`mt-0.5 line-clamp-1 text-white/70 ${t.sub}`}>
                {card.subtitle}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
