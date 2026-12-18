import Link from "next/link";
import Bola from "@/components/ui/Bola";
import { comoSeAbre } from "@/components/game/como-se-abre";
import { requireUser } from "@/lib/auth/auth";
import type { PathStep } from "@/lib/game/game-path";
import { nextGoal } from "@/lib/game/objectives";
import { EmojiIcon } from "@/components/ui/EmojiText";

/** Una parte del juego que aún está cerrada: qué es y qué objetivo de los Primeros pasos la abre. */
export default async function PathLocked({ step }: { step: PathStep }) {
  const g = step.goal;
  // Si ya has hecho su paso y solo falta su día, lo dice («Mañana se abre la tienda»)
  const abre = step.wait ? { text: step.wait, href: "/juego", go: "Ir a jugar" } : comoSeAbre(await nextGoal((await requireUser()).id), g?.id);
  return (
    <div data-tour-spot="juego-sub" className="max-sm:rounded-[24px] max-sm:px-5 max-sm:py-5 flex flex-col items-center rounded-[32px] bg-white/[.05] px-6 py-14 text-center ring-1 ring-white/10">
      <span className="relative grid h-[120px] w-[120px] max-sm:h-[72px] max-sm:w-[72px] max-sm:!text-[28px] place-items-center rounded-full text-[56px]" style={{ background: `radial-gradient(circle at 30% 25%, ${step.color}, #0b1020 120%)` }}>
        <span className="opacity-60 grayscale"><EmojiIcon emoji={step.emoji} size={80} fallback="juego" className="max-sm:!h-12 max-sm:!w-12" /></span>
        <Bola name="bloqueado" size={52} className="absolute -bottom-2 -right-3 max-sm:!h-10 max-sm:!w-10" />
      </span>
      <h1 className="mt-6 max-sm:mt-2.5 max-sm:!text-[26px] max-sm:!font-normal text-[34px] font-semibold tracking-[-0.03em]">{step.name}</h1>
      {/* Móvil: una frase con lo que falta y un botón que lleva allí */}
      <p className="mt-2 text-[17px] leading-snug text-white/85 sm:hidden">Aún no está abierto. {abre.text}</p>
      {step.wait && <p className="mt-6 text-[18px] font-semibold max-sm:hidden">🔒 {step.wait}</p>}
      <Link href={abre.href} className="vm-white mt-4 flex min-h-14 w-full items-center justify-center rounded-full px-5 text-[17px] font-bold sm:hidden">
        {abre.go}
      </Link>
      <p className="mt-2 max-w-[520px] max-sm:hidden text-[17px] text-white/65">{step.what}.</p>
      {g && !step.wait && (
        <p className="mt-6 text-[16px] font-medium max-sm:hidden">
          Se abre con el paso {step.goalIndex + 1} de los Primeros pasos: <EmojiIcon emoji={g.emoji} size={22} className="-my-1 mr-1 align-middle" />{g.goal}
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
      <Bola name="bloqueado" size={20} className="-my-1 mr-1.5 align-middle" />Así es por dentro. Aún está cerrada<span className="max-sm:hidden">{g ? `: se abre con el paso ${step.goalIndex + 1} de los Primeros pasos (${g.goal})` : ""}</span>.
    </p>
  );
}
