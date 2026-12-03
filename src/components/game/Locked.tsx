import GameIcon from "@/components/game/GameIcon";
import type { FeatureState } from "@/lib/unlocks";

/** Lo que aún no está desbloqueado: qué es y qué te falta. */
export default function Locked({ f }: { f: FeatureState }) {
  return (
    <section className="rounded-[28px] bg-white px-6 py-12 text-center">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-page text-mute">
        <GameIcon name="lock" size={28} />
      </span>
      <h2 className="mt-4 text-[26px] font-bold tracking-[-0.02em]">Aún bloqueado</h2>
      <p className="mt-1 text-[17px] text-ink-2">Se desbloquea {f.when.toLowerCase()}.</p>
      <p className="mt-1 text-[15px] text-mute">{f.left}.</p>
    </section>
  );
}
