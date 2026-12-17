"use client";

import Image from "next/image";
import Link from "next/link";
import Bola, { type BolaName } from "@/components/ui/Bola";
import { KIND_COLOR, type Tier } from "@/lib/game/vm-rules";
import type { CardView, SlotView } from "./VmCards";

/**
 * Mi equipo como un campo (Pau, 17-12-2026, propuesta B): los 5 huecos a la vez, sin deslizar.
 * lleno = la foto; libre = borde de rayas con «+»; cerrado = oscuro con candado y lo que lo abre.
 * Se distinguen por forma y claridad, no solo por color (Pau es daltónico).
 */

const AMARILLO = "#f7d150";
const TINTA = "#3b2a00";
const POS = "50% 30%";

/** Lo que abre cada hueco cerrado, en corto y con su icono. */
const ABRE: Record<string, { icon: BolaName; corto: string }> = {
  inicio: { icon: "b-equipo", corto: "Desde el principio" },
  partida: { icon: "o-ataque", corto: "Gana 1 partida" },
  huevo: { icon: "huevo", corto: "Abre 1 huevo" },
  nivel: { icon: "pasaporte", corto: "Nivel 25" },
  maestro: { icon: "o-trofeo", corto: "Nivel 50" },
};
const abre = (l: SlotView) => ABRE[l.id] ?? { icon: "bloqueado" as BolaName, corto: l.text };

const marco = (t: Tier) => (t === "oro" ? "ring-[3px] ring-[#ffd60a]" : t === "plata" ? "ring-[3px] ring-[#c9d4e2]/80" : "ring-1 ring-white/25");

export type EquipoProps = {
  size: number;
  team: CardView[];
  locked: SlotView[];
  mine: number;
  total: number;
  pending: boolean;
  /** Hueco sobre el que se está arrastrando, y quién va en la mano. */
  over: number | null;
  dragging: string | null;
  dragProps: (id: string) => object;
  onFree: (i: number) => void;
  onOpen: (id: string) => void;
  onChange: (i: number) => void;
  best: { show: boolean; done: boolean; run: () => void };
};

function Candado({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
function Check({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}
function Mas({ small = false }: { small?: boolean }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-full font-bold leading-none ${small ? "h-9 w-9 text-[22px]" : "h-12 w-12 text-[28px]"}`} style={{ background: AMARILLO, color: TINTA }}>
      +
    </span>
  );
}
/** «Elegir los mejores por mí»: el botón grande y una línea que dice qué hace. */
function Mejores({ p, className = "" }: { p: EquipoProps; className?: string }) {
  if (p.mine === 0)
    return (
      <div className={className}>
        <Link href="/juego/tienda" className="flex min-h-14 w-full items-center justify-center rounded-full text-[17px] font-bold" style={{ background: AMARILLO, color: TINTA }}>
          Conseguir personajes
        </Link>
        <p className="mt-2 text-center text-[13px] text-white/60">Salen en los sobres de la tienda.</p>
      </div>
    );
  if (p.best.done || !p.best.show)
    return (
      <p className={`flex items-center justify-center gap-2 text-[15px] text-white/75 ${className}`}>
        <span className="vm-white grid h-7 w-7 place-items-center rounded-full">
          <Check className="h-4 w-4" />
        </span>
        Ya llevas a tus mejores
      </p>
    );
  return (
    <div className={className}>
      <button
        type="button"
        disabled={p.pending}
        onClick={p.best.run}
        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full text-[17px] font-bold transition hover:brightness-105 active:scale-[.98] disabled:opacity-50 sm:mx-auto sm:max-w-[420px]"
        style={{ background: AMARILLO, color: TINTA }}
      >
        Elegir los mejores por mí
      </button>
      <p className="mt-2 text-center text-[13px] text-white/60">Pone a tus personajes más fuertes, sin repetir habilidad.</p>
    </div>
  );
}

/** Resumen de una línea: cuántos llevas, y una fila de 5 marcas (lleno, libre, cerrado). */
function Resumen({ p }: { p: EquipoProps }) {
  const marks = [...Array.from({ length: p.size }, (_, i) => (i < p.team.length ? "lleno" : "libre")), ...p.locked.map(() => "cerrado")];
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p className="text-[17px] font-semibold">
        Llevas {p.team.length} de {p.size}
        {p.locked.length > 0 && <span className="font-normal text-white/55"> · {p.locked.length} {p.locked.length === 1 ? "cerrado" : "cerrados"}</span>}
      </p>
      <span className="flex items-center gap-1.5" aria-hidden>
        {marks.map((m, i) =>
          m === "lleno" ? (
            <span key={i} className="h-4 w-4 rounded-[5px]" style={{ background: AMARILLO }} />
          ) : m === "libre" ? (
            <span key={i} className="h-4 w-4 rounded-[5px] border-2 border-dashed" style={{ borderColor: AMARILLO }} />
          ) : (
            <span key={i} className="grid h-4 w-4 place-items-center text-white/40">
              <Candado className="h-4 w-4" />
            </span>
          ),
        )}
      </span>
    </div>
  );
}

/* ================= A · Todos los huecos en una rejilla ================= */

export default function EquipoCampo({ p }: { p: EquipoProps }) {
  // 5 sitios: 1 delante, 2 en medio, 2 atrás
  const spot = (i: number) => {
    if (i < p.size) {
      const c = p.team[i];
      if (!c)
        return (
          <button key={`l${i}`} type="button" data-slot={i} disabled={p.pending} onClick={() => p.onFree(i)} className="flex w-[104px] flex-col items-center sm:w-[150px]">
            <span
              className={`grid h-[84px] w-[84px] place-items-center rounded-full border-[2.5px] border-dashed bg-[#0b1430] sm:h-[96px] sm:w-[96px] ${p.over === i ? "scale-105 bg-[#f7d150]/25" : ""}`}
              style={{ borderColor: AMARILLO }}
            >
              <Mas />
            </span>
            <span className="mt-1.5 text-[14px] font-semibold">Añadir</span>
          </button>
        );
      return (
        <button key={c.id} type="button" data-slot={i} {...p.dragProps(c.id)} onClick={() => p.onOpen(c.id)} className={`flex w-[104px] flex-col items-center sm:w-[150px] ${p.dragging === c.id ? "opacity-40" : ""}`}>
          <span className={`relative h-[84px] w-[84px] overflow-hidden rounded-full bg-white/10 sm:h-[96px] sm:w-[96px] ${p.over === i && p.dragging !== c.id ? "ring-[3px] ring-white" : marco(c.tier)}`}>
            {c.image && <Image src={c.image} alt="" fill sizes="120px" unoptimized className="object-cover" style={{ objectPosition: POS }} />}
          </span>
          <span className="mt-1.5 max-w-full truncate text-[14px] font-semibold">{c.name}</span>
          <span className="max-w-full truncate text-[12px]" style={{ color: KIND_COLOR[c.kind] }}>
            {c.ability}
          </span>
        </button>
      );
    }
    const l = p.locked[i - p.size];
    if (!l) return null;
    return (
      <Link key={l.id} href={l.href} className="flex w-[104px] flex-col items-center sm:w-[150px]">
        <span className="relative grid h-[84px] w-[84px] place-items-center rounded-full bg-black/50 text-white/45 ring-1 ring-white/10 sm:h-[96px] sm:w-[96px]">
          <Candado className="h-8 w-8" />
          <span className="absolute -bottom-1 -right-1">
            <Bola name={abre(l).icon} size={32} />
          </span>
        </span>
        <span className="mt-1.5 text-center text-[13px] leading-tight text-white/60">{abre(l).corto}</span>
      </Link>
    );
  };
  return (
    <div className="space-y-4">
      <Resumen p={p} />
      <div className="relative overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,#16244f,#0e1838)] px-2 py-5 ring-1 ring-white/10 sm:py-5">
        {/* Rayas del campo */}
        <span aria-hidden className="pointer-events-none absolute inset-3 rounded-[18px] border-2 border-white/10" />
        <span aria-hidden className="pointer-events-none absolute inset-x-3 top-1/2 h-0.5 bg-white/10" />
        <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/10" />
        <div className="relative flex flex-col items-center gap-3 sm:gap-2">
          <div className="flex justify-center">{spot(0)}</div>
          <div className="flex justify-center gap-10 sm:gap-28">
            {spot(1)}
            {spot(2)}
          </div>
          <div className="flex justify-center gap-10 sm:gap-28">
            {spot(3)}
            {spot(4)}
          </div>
        </div>
      </div>
      {/* Leyenda con formas, no solo colores */}
      <div className="flex items-center justify-center gap-5 text-[13px] text-white/65">
        <span className="flex items-center gap-1.5">
          <span className="h-4 w-4 rounded-full" style={{ background: AMARILLO }} /> Juega
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-4 w-4 rounded-full border-2 border-dashed" style={{ borderColor: AMARILLO }} /> Libre
        </span>
        <span className="flex items-center gap-1.5">
          <Candado className="h-4 w-4" /> Cerrado
        </span>
      </div>
      <Mejores p={p} />
    </div>
  );
}

