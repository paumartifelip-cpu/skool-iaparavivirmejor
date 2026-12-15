import Link from "next/link";
import type { PathStep } from "@/lib/game/game-path";

/** Una parte del juego que aún está cerrada: qué es y qué objetivo de los Primeros pasos la abre. */
export default function PathLocked({ step }: { step: PathStep }) {
  const g = step.goal;
  return (
    <div data-tour-spot="juego-sub" className="flex flex-col items-center rounded-[32px] bg-white/[.05] px-6 py-14 text-center ring-1 ring-white/10">
      <span className="relative grid h-[120px] w-[120px] place-items-center rounded-full text-[56px]" style={{ background: `radial-gradient(circle at 30% 25%, ${step.color}, #0b1020 120%)` }}>
        <span className="opacity-60 grayscale">{step.emoji}</span>
        <span className="absolute -bottom-1 -right-1 grid h-11 w-11 place-items-center rounded-full bg-[#1a1d2b] text-[22px] ring-2 ring-white/20">🔒</span>
      </span>
      <h1 className="mt-6 text-[34px] font-semibold tracking-[-0.03em]">{step.name}</h1>
      <p className="mt-2 max-w-[520px] text-[17px] text-white/65">{step.what}.</p>
      {g && (
        <p className="mt-6 text-[16px] font-medium">
          Se abre con el paso {step.goalIndex + 1} de los Primeros pasos: {g.emoji} {g.goal}
        </p>
      )}
      <Link href="/juego/objetivos" className="ps-sel mt-7 rounded-full vm-white px-7 py-3.5 text-[16px] font-semibold">
        Ver mis objetivos
      </Link>
    </div>
  );
}

/** Durante el recorrido, la parte se enseña de verdad aunque esté cerrada: este aviso dice cuándo se abre. */
export function PathPreviewNote({ step }: { step: PathStep }) {
  const g = step.goal;
  return (
    <p className="rounded-[18px] bg-white/[.06] px-4 py-3 text-[15px] text-white/80 ring-1 ring-white/12">
      🔒 Así es por dentro. Aún está cerrada{g ? `: se abre con el paso ${step.goalIndex + 1} de los Primeros pasos (${g.emoji} ${g.goal})` : ""}.
    </p>
  );
}
