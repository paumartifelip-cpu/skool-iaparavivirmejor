import Link from "next/link";
import type { PathStep } from "@/lib/game-path";

/** Una parada del camino que aún está cerrada: qué es y cuánto te falta aprender para abrirla. */
export default function PathLocked({ step, lessons }: { step: PathStep; lessons: number }) {
  const pct = step.total ? Math.round(((step.total - step.left) / step.total) * 100) : 0;
  return (
    <div className="space-y-6">
      <Link href="/juego#camino" className="ps-sel inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-[14px] font-semibold text-white/85 hover:bg-white/20">
        <span className="text-[18px] leading-none">‹</span> Tu camino
      </Link>
      <div className="flex flex-col items-center rounded-[32px] bg-white/[.05] px-6 py-14 text-center ring-1 ring-white/10">
        <span className="relative grid h-[120px] w-[120px] place-items-center rounded-full text-[56px]" style={{ background: `radial-gradient(circle at 30% 25%, ${step.color}, #0b1020 120%)` }}>
          <span className="opacity-60 grayscale">{step.emoji}</span>
          <span className="absolute -bottom-1 -right-1 grid h-11 w-11 place-items-center rounded-full bg-[#1a1d2b] text-[22px] ring-2 ring-white/20">🔒</span>
        </span>
        <h1 className="mt-6 text-[34px] font-semibold tracking-[-0.03em]">{step.name}</h1>
        <p className="mt-2 max-w-[520px] text-[17px] text-white/65">{step.what}.</p>
        <p className="mt-6 text-[16px] font-medium">
          Se abre con {step.courses ? "tu primer curso terminado" : `${step.total} lecciones acabadas`}
        </p>
        <div className="mt-3 h-2.5 w-full max-w-[360px] overflow-hidden rounded-full bg-white/10">
          <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: step.color }} />
        </div>
        <p className="mt-2 text-[14px] text-white/55">
          {step.courses ? "Acaba un curso entero" : `Llevas ${lessons}. Te ${step.left === 1 ? "falta 1 lección" : `faltan ${step.left} lecciones`}.`}
        </p>
        <Link href="/classroom" className="ps-sel mt-7 rounded-full vm-white px-7 py-3.5 text-[16px] font-semibold">
          Ir a aprender
        </Link>
      </div>
    </div>
  );
}
