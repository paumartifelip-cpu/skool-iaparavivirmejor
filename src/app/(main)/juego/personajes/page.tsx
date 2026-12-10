import PathLocked from "@/components/game/PathLocked";
import { pathGate } from "@/lib/game/game-path";
import VmCards from "@/components/vm/VmCards";
import VmOverlays from "@/components/vm/VmOverlays";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { activeSquadOf, ensureMember, myCards, powersOf } from "@/lib/game/vm";
import { pendingIntros, unopenedPacks } from "@/lib/game/vm-cards";
import { ABILITIES, abilityText, GAME_CHAR, MAX_ACTIVE_CARDS } from "@/lib/game/vm-rules";

export const metadata = { title: "Personajes" };

/** Tus personajes del juego (equipa hasta 3 activos a la vez) y tus sobres. */
export default async function PersonajesPage() {
  const user = await requireUser();
  const gate = await pathGate(user, "personajes");
  if (gate) return <PathLocked step={gate} />;
  await ensureMember(user);
  const [mine, activeIds, powers, all, packs, intros] = await Promise.all([
    myCards(user.id),
    activeSquadOf(user.id),
    powersOf(user.id),
    db.prepare("SELECT id, name, image FROM cards WHERE active = 1 AND course_id IS NULL ORDER BY position").all() as Promise<{ id: string; name: string; image: string | null }[]>,
    unopenedPacks(user.id),
    pendingIntros(user),
  ]);
  const have = new Set(mine.map((c) => c.id));
  const cards = all
    .filter((c) => GAME_CHAR[c.id])
    .map((c) => {
      const g = GAME_CHAR[c.id];
      const best = powers[g.ability];
      return {
        id: c.id,
        name: c.name,
        image: c.image,
        tier: g.tier,
        have: have.has(c.id),
        ability: ABILITIES[g.ability].name,
        kind: ABILITIES[g.ability].kind,
        text: abilityText(g.ability, g.value),
        // Si tienes otro EQUIPADO con la misma habilidad más fuerte, cuenta ese
        beatenBy: activeIds.includes(c.id) && best && best.card !== c.name && best.value > g.value ? best.card : null,
      };
    });
  return (
    <div className="space-y-10">
      <VmOverlays unlocks={[]} intros={intros} />
      <div>
        <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45">Personajes</p>
        <h1 className="mt-2 text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[56px]">Tus personajes</h1>
        <p className="mt-3 max-w-[660px] text-[17px] text-white/60">
          Equipa hasta <b className="text-white">{MAX_ACTIVE_CARDS} personajes activos</b> a la vez: solo cuentan sus habilidades y puedes cambiarlos cuando quieras según tu estrategia.
        </p>
      </div>
      <VmCards cards={cards} activeIds={activeIds} packs={packs} />
    </div>
  );
}
