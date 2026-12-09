import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

/**
 * El armazón de cada página de Objetivos: en claro (estilo Google), con cabecera fija
 * (sección, título, una frase) y el contenido debajo. Mismo estilo en todas para que se lea igual.
 */
export const LIGHT = {
  background: "#f8fafd",
  color: "#1f1f1f",
  "--color-page": "#f0f4f9",
  "--color-ink": "#1f1f1f",
  "--color-ink-2": "#444746",
  "--color-mute": "#747775",
  "--color-line": "#dde3ea",
} as CSSProperties;

export const INK = "#1f1f1f";
export const INK2 = "#444746";
export const MUTE = "#747775";
export const LINE = "#dde3ea";
export const BLUE = "#0b57d0";
export const BLUE_SOFT = "#e8f0fe";
export const GREEN = "#137333";
export const GREEN_SOFT = "#e6f4ea";

export default function ObjPage({ title, text, aside, children }: { title: string; text: string; aside?: ReactNode; children: ReactNode }) {
  return (
    // .game-light-zone (globals.css) devuelve sus colores claros a lo que hay dentro aunque el juego sea oscuro.
    <div className="game-light-zone relative left-1/2 -mb-8 min-h-[70vh] w-screen -translate-x-1/2 md:-mb-10" style={LIGHT}>
      <div className="mx-auto max-w-[1080px] px-5 pb-20 pt-10">
        <header className="flex flex-wrap items-end justify-between gap-6 border-b pb-8" style={{ borderColor: LINE }}>
          <div className="min-w-[260px] max-w-[680px] flex-1">
            <Link href="/juego/objetivos" className="text-[12px] font-semibold uppercase tracking-[.18em]" style={{ color: BLUE }}>
              Objetivos
            </Link>
            <h1 className="mt-2 text-[38px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[48px]" style={{ color: INK }}>
              {title}
            </h1>
            <p className="mt-3 text-[17px] leading-relaxed" style={{ color: INK2 }}>
              {text}
            </p>
          </div>
          {aside}
        </header>
        <div className="pt-10">{children}</div>
      </div>
    </div>
  );
}

/** Un dato grande con su etiqueta (para la derecha de la cabecera). */
export function Figure({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="text-right">
      <p className="text-[40px] font-semibold leading-none tracking-[-0.04em] tabular-nums" style={{ color: INK }}>
        {value}
      </p>
      <p className="mt-2 text-[13px] font-medium uppercase tracking-[.12em]" style={{ color: MUTE }}>
        {label}
      </p>
    </div>
  );
}

/** Tarjeta blanca básica. */
export function Card({ children, className = "", tone }: { children: ReactNode; className?: string; tone?: string }) {
  return (
    <div className={`rounded-[24px] ring-1 ring-black/[.08] ${className}`} style={{ background: tone ?? "#fff" }}>
      {children}
    </div>
  );
}

/** Título de un bloque dentro de una página. */
export function BlockTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 className="text-[20px] font-semibold tracking-[-0.015em]" style={{ color: INK }}>
        {children}
      </h2>
      {right && (
        <span className="text-[14px] tabular-nums" style={{ color: MUTE }}>
          {right}
        </span>
      )}
    </div>
  );
}

/** Barra de progreso fina. */
export function Progress({ value, color = BLUE }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full" style={{ background: "#e1e3e1" }}>
      <span className="block h-full rounded-full transition-all duration-700" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}
