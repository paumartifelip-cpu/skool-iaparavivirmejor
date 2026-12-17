import Link from "next/link";
import { comoSeAbre } from "@/components/game/como-se-abre";
import { requireUser } from "@/lib/auth/auth";
import type { PathStep } from "@/lib/game/game-path";
import { nextGoal } from "@/lib/game/objectives";

/** Una parte del juego que aún está cerrada: qué es y qué objetivo de los Primeros pasos la abre. */
export default async function PathLocked({ step }: { step: PathStep }) {
  const g = step.goal;
  const abre = comoSeAbre(await nextGoal((await requireUser()).id), g?.id);
  return (
    <div data-tour-spot="juego-sub" className="max-sm:rounded-[24px] max-sm:px-5 max-sm:py-5 flex flex-col items-center rounded-[32px] bg-white/[.05] px-6 py-14 text-center ring-1 ring-white/10">
      <span className="relative grid h-[120px] w-[120px] max-sm:h-[72px] max-sm:w-[72px] max-sm:!text-[28px] place-items-center rounded-full text-[56px]" style={{ background: `radial-gradient(circle at 30% 25%, ${step.color}, #0b1020 120%)` }}>
        <span className="opacity-60 grayscale">{step.emoji}</span>
        <span className="absolute -bottom-1 -right-1 grid h-11 w-11 max-sm:h-9 max-sm:w-9 max-sm:!text-[17px] place-items-center rounded-full bg-[#1a1d2b] text-[22px] ring-2 ring-white/20">🔒</span>
      </span>
      <h1 className="mt-6 max-sm:mt-2.5 max-sm:!text-[26px] max-sm:!font-normal text-[34px] font-semibold tracking-[-0.03em]">{step.name}</h1>
      {/* Móvil: una frase con lo que falta y un botón que lleva allí */}
      <p className="mt-2 text-[17px] leading-snug text-white/85 sm:hidden">Aún está cerrado. {abre.text}</p>
      <Link href={abre.href} className="vm-white mt-4 flex min-h-14 w-full items-center justify-center rounded-full px-5 text-[17px] font-bold sm:hidden">
        {abre.go}
      </Link>
      <p className="mt-2 max-w-[520px] max-sm:hidden text-[17px] text-white/65">{step.what}.</p>
      {g && (
        <p className="mt-6 text-[16px] font-medium max-sm:hidden">
          Se abre con el paso {step.goalIndex + 1} de los Primeros pasos: {g.emoji} {g.goal}
        </p>
      )}
      <Link href="/juego/objetivos" className="ps-sel mt-7 max-sm:hidden rounded-full vm-white px-7 py-3.5 text-[16px] font-semibold">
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
      🔒 Así es por dentro. Aún está cerrada<span className="max-sm:hidden">{g ? `: se abre con el paso ${step.goalIndex + 1} de los Primeros pasos (${g.emoji} ${g.goal})` : ""}</span>.
    </p>
  );
}
