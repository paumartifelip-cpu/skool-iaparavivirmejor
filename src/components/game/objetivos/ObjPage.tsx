import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

/**
 * El armazón de cada página de Objetivos: fondo claro limpio con estética consola PS5
 * (tarjetas táctiles con foco azul PlayStation `.game-tile` / `.ps-sel`, tipografía grande y minimalista).
 */
export const LIGHT = {
  background: "linear-gradient(180deg, #f4f7fc 0%, #f8fafd 45%, #ffffff 100%)",
  color: "#111827",
  "--color-page": "#eef2f8",
  "--color-ink": "#111827",
  "--color-ink-2": "#3f4756",
  "--color-mute": "#6b7280",
  "--color-line": "rgba(15, 23, 42, 0.09)",
} as CSSProperties;

export const INK = "#111827";
export const INK2 = "#3f4756";
export const MUTE = "#6b7280";
export const LINE = "rgba(15, 23, 42, 0.09)";
export const BLUE = "#0a84ff";
export const BLUE_SOFT = "rgba(10, 132, 255, 0.11)";
export const GREEN = "#16a34a";
export const GREEN_SOFT = "rgba(22, 163, 74, 0.12)";

export default function ObjPage({ title, text, aside, children }: { title: string; text: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="game-light game-light-zone relative left-1/2 -mb-8 min-h-[70vh] w-screen -translate-x-1/2 md:-mb-10" style={LIGHT}>
      <div className="mx-auto max-w-[1080px] px-5 pb-20 pt-10">
        <header className="flex flex-wrap items-end justify-between gap-6 border-b pb-8" style={{ borderColor: LINE }}>
          <div className="min-w-[260px] max-w-[680px] flex-1">
            <Link href="/juego/objetivos" className="text-[12px] font-bold uppercase tracking-[.22em]" style={{ color: BLUE }}>
              Objetivos
            </Link>
            <h1 className="mt-2 text-[38px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[48px]" style={{ color: INK }}>
              {title}
            </h1>
            <p className="mt-3 text-[16px] leading-relaxed sm:text-[17px]" style={{ color: INK2 }}>
              {text}
            </p>
          </div>
          {aside}
        </header>
        <div className="pt-9">{children}</div>
      </div>
    </div>
  );
}

/** Un dato grande con su etiqueta (para la derecha de la cabecera). */
export function Figure({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="rounded-2xl bg-white px-5 py-3.5 text-right shadow-[0_8px_24px_-12px_rgba(15,23,42,.12)] ring-1 ring-black/[.06]">
      <p className="text-[36px] font-semibold leading-none tracking-[-0.04em] tabular-nums" style={{ color: INK }}>
        {value}
      </p>
      <p className="mt-2 text-[11px] font-bold uppercase tracking-[.16em]" style={{ color: MUTE }}>
        {label}
      </p>
    </div>
  );
}

/** Tarjeta clara estilo consola PS5. */
export function Card({ children, className = "", tone }: { children: ReactNode; className?: string; tone?: string }) {
  return (
    <div
      className={`rounded-[24px] shadow-[0_10px_30px_-16px_rgba(15,23,42,.12)] ring-1 ring-black/[.07] ${className}`}
      style={{ background: tone ?? "#ffffff" }}
    >
      {children}
    </div>
  );
}

/** Título de un bloque dentro de una página. */
export function BlockTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 className="text-[20px] font-semibold tracking-[-0.02em]" style={{ color: INK }}>
        {children}
      </h2>
      {right && (
        <span className="text-[13px] font-medium tabular-nums" style={{ color: MUTE }}>
          {right}
        </span>
      )}
    </div>
  );
}

/** Barra de progreso fina estilo consola. */
export function Progress({ value, color = BLUE }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-black/[.07]">
      <span
        className="block h-full rounded-full transition-all duration-700"
        style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }}
      />
    </div>
  );
}
