"use client";

import { useRef } from "react";
import { lookFor, TIERS, type Tier, badgeLook } from "@/lib/rewards/card-designs";

export type PlayerCardData = {
  name: string;
  avatar: string | null;
  media: number;
  tier: Tier;
  role: string;
  stats: { code: string; value: number }[];
  design: string | null;
  level: number;
  badge?: string | null;
};

const WIDTH = { xs: 110, sm: 168, md: 240, lg: 320 } as const;
// Forma de carta de jugador: picos arriba y abajo
const SHAPE = "polygon(9% 2.6%, 34% 2.6%, 50% 0, 66% 2.6%, 91% 2.6%, 100% 9%, 100% 89%, 88% 95.5%, 50% 100%, 12% 95.5%, 0 89%, 0 9%)";

/** Tu carta de alumno: media, foto, nombre y 6 estadísticas. Se inclina al pasar el ratón. */
export default function PlayerCardView({
  card,
  size = "md",
  interactive = true,
  className = "",
}: {
  card: PlayerCardData;
  size?: keyof typeof WIDTH;
  interactive?: boolean;
  className?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const look = lookFor(card.tier, card.design);
  const w = WIDTH[size];
  const special = !!card.design;

  function move(e: React.PointerEvent) {
    if (!interactive || !el.current) return;
    const b = el.current.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width;
    const y = (e.clientY - b.top) / b.height;
    el.current.style.setProperty("--rx", `${(0.5 - y) * 16}deg`);
    el.current.style.setProperty("--ry", `${(x - 0.5) * 20}deg`);
    el.current.style.setProperty("--mx", `${x * 100}%`);
    el.current.style.setProperty("--my", `${y * 100}%`);
  }
  function leave() {
    el.current?.style.setProperty("--rx", "0deg");
    el.current?.style.setProperty("--ry", "0deg");
    el.current?.style.setProperty("--mx", "50%");
    el.current?.style.setProperty("--my", "30%");
  }

  return (
    <div className={`[perspective:1000px] ${className}`} style={{ width: w, fontSize: w / 16 }}>
      <div
        ref={el}
        onPointerMove={move}
        onPointerLeave={leave}
        className="relative transition-transform duration-200 ease-out"
        style={{
          transform: "rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))",
          filter: `drop-shadow(0 0.7em 1.4em ${look.glow})`,
        }}
      >
        <div className="relative aspect-[5/7.1] w-full overflow-hidden" style={{ clipPath: SHAPE, background: look.bg, color: look.ink }}>
          {/* Líneas finas de fondo y brillo que sigue al ratón */}
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{ background: `repeating-linear-gradient(135deg, transparent 0 0.9em, ${look.line} 0.9em 0.95em)` }}
          />
          <div
            className="pointer-events-none absolute inset-0 mix-blend-overlay"
            style={{ background: "radial-gradient(circle at var(--mx,50%) var(--my,30%), rgba(255,255,255,.75), transparent 45%)" }}
          />
          {special && (
            <div
              className="pc-sheen pointer-events-none absolute inset-0"
              style={{ background: "linear-gradient(115deg, transparent 35%, rgba(255,255,255,.35) 48%, transparent 60%)", backgroundSize: "250% 100%" }}
            />
          )}

          {/* Foto */}
          <div className="absolute right-[6%] top-[9%] h-[48%] w-[64%]">
            {card.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img loading="lazy" decoding="async"
                src={card.avatar}
                alt=""
                draggable={false}
                className="h-full w-full object-cover"
                style={{ maskImage: "linear-gradient(180deg,#000 62%,transparent 98%)", WebkitMaskImage: "linear-gradient(180deg,#000 62%,transparent 98%)", borderRadius: "0.6em 0.6em 0 0" }}
              />
            ) : (
              <div className="grid h-full w-full place-items-center text-[4.5em] font-black opacity-70">{card.name.trim()[0]?.toUpperCase() ?? "?"}</div>
            )}
          </div>

          {/* Media, rol y nivel */}
          <div className="absolute left-[9%] top-[10%] flex flex-col items-center leading-none">
            <span className="text-[3.3em] font-black tracking-[-0.04em] tabular-nums">{card.media}</span>
            <span className="mt-[0.2em] text-[0.58em] font-bold uppercase tracking-[.1em]">{card.role}</span>
            <span className="my-[0.5em] h-px w-[2.2em]" style={{ background: look.line }} />
            <span className="grid h-[1.9em] w-[1.9em] place-items-center rounded-full text-[0.85em] font-black" style={{ border: `0.12em solid ${look.line}` }} title={`Nivel ${card.level}`}>
              {card.level}
            </span>
            {badgeLook(card.badge) && <span className="mt-[0.45em] text-[1.3em]">{badgeLook(card.badge)!.emoji}</span>}
          </div>

          {/* Nombre */}
          <div className="absolute inset-x-[8%] top-[58%] text-center">
            <div className="truncate text-[1.35em] font-black uppercase tracking-[.02em]">{card.name}</div>
            <div className="mx-auto mt-[0.25em] h-px w-[82%]" style={{ background: look.line }} />
          </div>

          {/* Estadísticas */}
          <div className="absolute inset-x-[12%] top-[69%] grid grid-cols-2 gap-x-[1.2em] gap-y-[0.2em]">
            {card.stats.map((s) => (
              <div key={s.code} className="flex items-baseline gap-[0.35em] leading-tight">
                <b className="w-[1.4em] text-right text-[1.15em] font-black tabular-nums">{s.value}</b>
                <span className="text-[0.85em] font-semibold uppercase opacity-85">{s.code}</span>
              </div>
            ))}
          </div>

          {/* Categoría o diseño especial */}
          <div className="absolute inset-x-0 bottom-[5.5%] text-center text-[0.62em] font-bold uppercase tracking-[.22em] opacity-80">
            {look.label ?? (special ? look.name : TIERS[card.tier].name)}
          </div>
        </div>
      </div>
    </div>
  );
}
