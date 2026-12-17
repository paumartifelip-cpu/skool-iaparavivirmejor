import PathLocked, { PathPreviewNote } from "@/components/game/PathLocked";
import { pathGate } from "@/lib/game/game-path";
import VmCards from "@/components/vm/VmCards";
import VmOverlays from "@/components/vm/VmOverlays";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { activeSquadOf, ensureMember, myCards, powersOf, squadSlotsOf } from "@/lib/game/vm";
import { pendingIntros } from "@/lib/game/vm-cards";
import { ABILITIES, abilityText, EXCLUSIVE_IDS, GAME_CHAR, MAX_ACTIVE_CARDS, priceOf } from "@/lib/game/vm-rules";

export const metadata = { title: "Personajes" };

/** Tus personajes del juego: tu equipo (empieza con 1 hueco y se abren hasta 5; solo cuentan esos) y tu colección. */
export default async function PersonajesPage() {
  const user = await requireUser();
  const gate = await pathGate(user, "personajes");
  // En el recorrido se enseña por dentro aunque esté cerrada (con un aviso); fuera de él, el candado
  const touring = (user.tour_step ?? 99) < 99;
  if (gate && !touring) return <PathLocked step={gate} />;
  await ensureMember(user);
  const [mine, activeIds, powers, all, intros, slots] = await Promise.all([
    myCards(user.id),
    activeSquadOf(user.id),
    powersOf(user.id),
    db.prepare("SELECT id, name, image FROM cards WHERE active = 1 AND course_id IS NULL ORDER BY position").all() as Promise<{ id: string; name: string; image: string | null }[]>,
    pendingIntros(user),
    squadSlotsOf(user.id),
  ]);
  const open = slots.filter((s) => s.open).length;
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
        exclusive: EXCLUSIVE_IDS.has(c.id),
        ability: ABILITIES[g.ability].name,
        kind: ABILITIES[g.ability].kind,
        text: abilityText(g.ability, g.value),
        // Para el equipo recomendado: el más fuerte de cada habilidad (precio y luego fuerza)
        worth: priceOf(g) * 100 + g.value,
        // Si tienes otro EQUIPADO con la misma habilidad más fuerte, cuenta ese
        beatenBy: activeIds.includes(c.id) && best && best.card !== c.name && best.value > g.value ? best.card : null,
      };
    });
  return (
    <div data-tour-spot="juego-sub" className="space-y-5 max-sm:space-y-3">
      {gate && <PathPreviewNote step={gate} />}
      {/* Durante el recorrido por la escuela no salen: se ven al terminarlo */}
      {(user.tour_step ?? 99) >= 99 && <VmOverlays unlocks={[]} intros={intros} />}
      <div className="pc-hide flex flex-wrap items-baseline justify-between gap-2 max-sm:hidden">
        <h1 className="max-sm:!text-[24px] text-[30px] font-semibold leading-none tracking-[-0.03em] sm:text-[36px]">Tus personajes</h1>
        <p className="text-[14px] text-white/60 max-sm:hidden">
          Cada uno tiene una habilidad y solo cuentan los de tu equipo: tienes <b className="text-white">{open} de {MAX_ACTIVE_CARDS} huecos</b> abiertos.
        </p>
      </div>
      <VmCards cards={cards} activeIds={activeIds} slots={slots} />
    </div>
  );
}
