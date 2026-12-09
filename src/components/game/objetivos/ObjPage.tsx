import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Armazón de cada página de Objetivos: estilo consola PS5 minimalista
 * (cristal oscuro translúcido, líneas finas, azul PlayStation y tipografía limpia).
 */
export const INK = "#f5f7fa";
export const INK2 = "rgba(255,255,255,.72)";
export const MUTE = "rgba(255,255,255,.48)";
export const LINE = "rgba(255,255,255,.10)";
export const BLUE = "#4da6ff";
export const BLUE_SOFT = "rgba(0,112,209,.24)";
export const GREEN = "#34d399";
export const GREEN_SOFT = "rgba(52,211,153,.16)";

export default function ObjPage({ title, text, aside, children }: { title: string; text: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[1080px] pb-16 pt-2">
      <header className="flex flex-wrap items-end justify-between gap-6 border-b pb-8" style={{ borderColor: LINE }}>
        <div className="min-w-[260px] max-w-[680px] flex-1">
          <Link href="/juego/objetivos" className="text-[12px] font-semibold uppercase tracking-[.22em]" style={{ color: BLUE }}>
            Objetivos
          </Link>
          <h1 className="mt-2 text-[36px] font-semibold leading-[1.06] tracking-[-0.03em] sm:text-[46px]" style={{ color: INK }}>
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
  );
}

/** Un dato grande con su etiqueta (para la derecha de la cabecera). */
export function Figure({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="rounded-2xl bg-white/[.04] px-5 py-3.5 text-right ring-1 ring-white/[.10] backdrop-blur-md">
      <p className="text-[36px] font-semibold leading-none tracking-[-0.04em] tabular-nums" style={{ color: INK }}>
        {value}
      </p>
      <p className="mt-2 text-[12px] font-semibold uppercase tracking-[.16em]" style={{ color: MUTE }}>
        {label}
      </p>
    </div>
  );
}

/** Tarjeta de cristal oscuro estilo PS5. */
export function Card({ children, className = "", tone }: { children: ReactNode; className?: string; tone?: string }) {
  return (
    <div
      className={`rounded-[22px] ring-1 ring-white/[.10] backdrop-blur-md ${className}`}
      style={{ background: tone ?? "rgba(255,255,255,.045)" }}
    >
      {children}
    </div>
  );
}

/** Título de un bloque dentro de una página. */
export function BlockTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 className="text-[19px] font-semibold tracking-[-0.015em]" style={{ color: INK }}>
        {children}
      </h2>
      {right && (
        <span className="text-[13px] tabular-nums" style={{ color: MUTE }}>
          {right}
        </span>
      )}
    </div>
  );
}

/** Barra de progreso fina con brillo suave. */
export function Progress({ value, color = BLUE }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-white/[.10]">
      <span
        className="block h-full rounded-full transition-all duration-700"
        style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color, boxShadow: `0 0 12px ${color}66` }}
      />
    </div>
  );
}
