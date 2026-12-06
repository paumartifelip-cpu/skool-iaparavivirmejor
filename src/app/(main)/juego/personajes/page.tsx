import PathLocked from "@/components/game/PathLocked";
import { learnedOf, pathGate } from "@/lib/game-path";
import VmCards from "@/components/vm/VmCards";
import VmNav from "@/components/vm/VmNav";
import VmOverlays from "@/components/vm/VmOverlays";
import { requireUser } from "@/lib/auth";
import { balanceOf } from "@/lib/coins";
import { ensureMember, fiveOf, lockedCards, myCards, teamMembers, unlocksOf } from "@/lib/vm";
import { autoFive, BUY_PRICE, pendingIntros, unopenedPacks } from "@/lib/vm-cards";
import { ABILITIES } from "@/lib/vm-rules";

export const metadata = { title: "Personajes" };

/** Tus personajes: sobres, tus 5 y tu colección. Se abre al acabar el primer curso. */
export default async function PersonajesPage() {
  const user = await requireUser();
  const gate = pathGate(user, "personajes");
  if (gate) return <PathLocked step={gate} lessons={learnedOf(user.id).lessons} />;
  const team = ensureMember(user);
  const open = unlocksOf(user);
  autoFive(user.id);
  const cards = myCards(user.id).map((c) => ({
    id: c.id,
    name: c.name,
    image: c.image,
    rarity: c.rarity,
    level: c.level,
    copies: c.copies,
    version: c.version,
    text: c.text,
    abilityName: c.ab ? ABILITIES[c.ab].name : null,
    kind: c.ab ? ABILITIES[c.ab].kind : null,
  }));
  const locked = lockedCards(user.id).map((l) => ({
    id: l.id,
    name: l.name,
    image: l.image,
    version: l.version,
    course: l.course_title,
  }));
  const mates = team ? teamMembers(team).filter((m) => m.id !== user.id).map((m) => ({ id: m.id, name: m.name })) : [];
  return (
    <div className="space-y-10">
      <VmOverlays unlocks={[]} intros={pendingIntros(user)} />
      <VmNav current="personajes" team={team} coins={balanceOf(user.id)} shop={open.tienda} cards />
      <div>
        <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45">Personajes</p>
        <h1 className="mt-2 text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[56px]">Tu equipo de personajes</h1>
        <p className="mt-3 max-w-[620px] text-[17px] text-white/60">Las preguntas las ganas tú. Tus personajes deciden cuánto vale cada victoria y cuánto aguantan vuestros países.</p>
      </div>
      <VmCards
        cards={cards}
        locked={locked}
        five={fiveOf(user.id)}
        packs={unopenedPacks(user.id)}
        coins={balanceOf(user.id)}
        shop={open.tienda}
        social={open.social}
        mates={mates}
        buyPrice={BUY_PRICE}
      />
    </div>
  );
}
