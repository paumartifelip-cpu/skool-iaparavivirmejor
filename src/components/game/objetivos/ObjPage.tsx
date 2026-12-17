import Link from "next/link";
import Bola, { type BolaName } from "@/components/ui/Bola";
import type { CSSProperties, ReactNode } from "react";
import { EmojiIcon } from "@/components/ui/EmojiText";

/**
 * Armazón de cada página de Objetivos: misma estética consola/jugable que Puzles (GameScreen),
 * pero en paleta clara, luminosa y minimalista.
 */
export const LIGHT = {
  background: "linear-gradient(180deg, #eef4ff 0%, #f6f9ff 40%, #ffffff 100%)",
  color: "#111827",
  "--color-page": "#eef2f8",
  "--color-ink": "#111827",
  "--color-ink-2": "#3f4756",
  "--color-mute": "#6b7280",
  "--color-line": "rgba(15, 23, 42, 0.08)",
} as CSSProperties;

export const INK = "#111827";
export const INK2 = "#3f4756";
export const MUTE = "#6b7280";
export const LINE = "rgba(15, 23, 42, 0.08)";
export const BLUE = "#0a84ff";
export const BLUE_SOFT = "rgba(10, 132, 255, 0.12)";
export const GREEN = "#16a34a";
export const GREEN_SOFT = "rgba(22, 163, 74, 0.12)";

export default function ObjPage({
  title,
  text,
  aside,
  emoji = "🎯",
  bola,
  accent = "linear-gradient(155deg,#0a84ff,#4f46e5)",
  children,
}: {
  title: string;
  text: string;
  aside?: ReactNode;
  emoji?: string;
  /** La bola de pelo de este apartado (sustituye al emoji). */
  bola?: BolaName;
  accent?: string;
  children: ReactNode;
}) {
  return (
    <div className="game-light game-light-zone relative left-1/2 -mb-8 min-h-[70vh] w-screen -translate-x-1/2 max-sm:-mb-28 md:-mb-10" style={LIGHT}>
      <div className="mx-auto max-w-[1080px] px-5 pb-20 pt-8 max-sm:px-4 max-sm:pb-28 max-sm:pt-4">
        {/* En el móvil, sin portada ni introducción: el título y directo a lo que hay que hacer */}
        <div className="flex min-h-12 items-center gap-3 sm:hidden">
          <h1 className="min-w-0 flex-1 text-[34px] font-extrabold leading-[1.15] tracking-[-0.02em]" style={{ color: INK }}>
            {title}
          </h1>
          {aside}
        </div>
        {/* Portada estilo consola/Puzles en claro */}
        <section className="relative overflow-hidden rounded-[32px] bg-white max-sm:hidden shadow-[0_18px_50px_-24px_rgba(10,132,255,.25)] ring-1 ring-black/[.06]">
          <span className="pointer-events-none absolute inset-0 opacity-[.12]" style={{ background: accent }} />
          <span className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-20 blur-3xl" style={{ background: accent }} />
          <div className="relative grid items-center gap-6 p-7 sm:p-10 lg:grid-cols-[1fr_auto]">
            <div className="cr-rise min-w-0">
              <Link
                href="/juego/objetivos"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-[12px] font-bold uppercase tracking-[.2em] ring-1 ring-black/[.07]"
                style={{ color: BLUE }}
              >
                Objetivos
              </Link>
              <h1 className="mt-3 text-[36px] font-bold leading-[1.04] tracking-[-0.035em] sm:text-[48px]" style={{ color: INK }}>
                {title}
              </h1>
              <p className="mt-3 max-w-[620px] text-[16px] leading-relaxed sm:text-[17px]" style={{ color: INK2 }}>
                {text}
              </p>
              {aside && <div className="mt-5">{aside}</div>}
            </div>
            {bola ? (
              <Bola name={bola} size={150} className="mx-auto hidden drop-shadow-[0_18px_30px_rgba(15,23,42,.22)] lg:block" />
            ) : (
            <span
              className="cr-float relative mx-auto hidden h-[136px] w-[136px] place-items-center rounded-[34px] text-[68px] shadow-[0_24px_50px_-14px_rgba(15,23,42,.35)] lg:grid"
              style={{ background: accent }}
              aria-hidden
            >
              <span className="absolute inset-0 rounded-[34px] bg-[radial-gradient(circle_at_30%_15%,rgba(255,255,255,.4),transparent_58%)]" />
              <span className="relative drop-shadow-[0_8px_16px_rgba(0,0,0,.28)]"><EmojiIcon emoji={emoji} size={80} fallback="objetivos" /></span>
            </span>
            )}
          </div>
        </section>

        <div className="pt-9 max-sm:pt-4">{children}</div>
      </div>
    </div>
  );
}

/** Un dato grande con su etiqueta (para la cabecera). */
export function Figure({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="inline-flex items-baseline gap-3 rounded-2xl bg-white/90 px-4 max-sm:shrink-0 max-sm:bg-transparent max-sm:px-0 max-sm:shadow-none max-sm:ring-0 py-2.5 shadow-[0_6px_20px_-10px_rgba(15,23,42,.15)] ring-1 ring-black/[.07]">
      <span className="text-[26px] font-bold leading-none tracking-[-0.03em] tabular-nums max-sm:!text-[17px] max-sm:font-normal max-sm:tracking-normal max-sm:!text-[#6b7280]" style={{ color: INK }}>
        {value}
      </span>
      <span className="text-[12px] font-bold uppercase tracking-[.14em] max-sm:sr-only" style={{ color: MUTE }}>
        {label}
      </span>
    </div>
  );
}

/** Tarjeta clara estilo consola. */
export function Card({ children, className = "", tone }: { children: ReactNode; className?: string; tone?: string }) {
  return (
    <div
      className={`rounded-[26px] shadow-[0_12px_32px_-16px_rgba(15,23,42,.12)] ring-1 ring-black/[.07] max-sm:rounded-[18px] max-sm:shadow-none ${className}`}
      style={{ background: tone ?? "#ffffff" }}
    >
      {children}
    </div>
  );
}

/** Título de un bloque dentro de una página. */
export function BlockTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4 max-sm:mb-3">
      <h2 className="text-[20px] font-bold tracking-[-0.02em] max-sm:!text-[17px] max-sm:font-normal max-sm:tracking-normal" style={{ color: INK }}>
        {children}
      </h2>
      {right && (
        <span className="text-[13px] font-semibold tabular-nums" style={{ color: MUTE }}>
          {right}
        </span>
      )}
    </div>
  );
}

/** Barra de progreso fina estilo consola. */
export function Progress({ value, color = BLUE }: { value: number; color?: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-black/[.07]">
      <span
        className="block h-full rounded-full transition-all duration-700"
        style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }}
      />
    </div>
  );
}
