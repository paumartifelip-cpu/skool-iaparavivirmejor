import PathLocked from "@/components/game/PathLocked";
import { pathGate } from "@/lib/game/game-path";
import VmCards from "@/components/vm/VmCards";
import VmOverlays from "@/components/vm/VmOverlays";
import { requireUser } from "@/lib/auth/auth";
import { balanceOf } from "@/lib/rewards/coins";
import { ensureMember, fiveOf, lockedCards, myCards, teamMembers, unlocksOf } from "@/lib/game/vm";
import { autoFive, BUY_PRICE, pendingIntros, unopenedPacks } from "@/lib/game/vm-cards";
import { ABILITIES } from "@/lib/game/vm-rules";

export const metadata = { title: "Personajes" };

/** Tus personajes: sobres, tus 5 y tu colección. Se abre al acabar el primer curso. */
export default async function PersonajesPage() {
  const user = await requireUser();
  const gate = await pathGate(user, "personajes");
  if (gate) return <PathLocked step={gate} />;
  const team = await ensureMember(user);
  const open = await unlocksOf(user);
  await autoFive(user.id);
  const cards = (await myCards(user.id)).map((c) => ({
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
  const locked = (await lockedCards(user.id)).map((l) => ({
    id: l.id,
    name: l.name,
    image: l.image,
    version: l.version,
    course: l.course_title,
  }));
  const mates = team ? (await teamMembers(team)).filter((m) => m.id !== user.id).map((m) => ({ id: m.id, name: m.name })) : [];
  return (
    <div className="space-y-10">
      <VmOverlays unlocks={[]} intros={await pendingIntros(user)} />
      <div>
        <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45">Personajes</p>
        <h1 className="mt-2 text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[56px]">Tus personajes</h1>
        <p className="mt-3 max-w-[620px] text-[17px] text-white/60">Las preguntas las ganas tú. Tus personajes deciden cuánto vale cada victoria y cuánto aguantan vuestros países.</p>
      </div>
      <VmCards
        cards={cards}
        locked={locked}
        five={await fiveOf(user.id)}
        packs={await unopenedPacks(user.id)}
        coins={await balanceOf(user.id)}
        shop={open.tienda}
        social={open.social}
        mates={mates}
        buyPrice={BUY_PRICE}
      />
    </div>
  );
}
