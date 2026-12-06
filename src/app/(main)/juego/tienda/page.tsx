import PathLocked from "@/components/game/PathLocked";
import { learnedOf, pathGate } from "@/lib/game-path";
import VmNav from "@/components/vm/VmNav";
import VmStore from "@/components/vm/VmStore";
import { requireUser } from "@/lib/auth";
import Coin from "@/components/coins/Coin";
import FreeChest from "@/components/coins/FreeChest";
import RescueButton from "@/components/coins/RescueButton";
import MarketBoard from "@/components/club/MarketBoard";
import { balanceOf, CHEST_ODDS, chestHours, chestReadyAt, RESCUE_PRICE, rescueOffer, serverTime } from "@/lib/coins";
import { equipped, ownedItems } from "@/lib/market";
import { dealOf, ITEMS, priceOf } from "@/lib/market-items";
import { playerCard } from "@/lib/player-card";
import { ensureMember, extraToday, unlocksOf } from "@/lib/vm";
import { MAX_PROTECTORS, PACK_PRICE, PROTECTOR_PRICE, protectorsOf, shopCatalog } from "@/lib/vm-cards";
import { BIG_PACK, DEAL_OFF, EXTRA_ATTACK_PRICE, GOLD_PACK_PRICE, MAX_EXTRA_BUY, SELL_PRICE } from "@/lib/vm-rules";

export const metadata = { title: "Tienda" };

/** La única tienda de la escuela: personajes, sobres y ventajas, el cofre gratis, el rescate de racha y lo de lucir. */
export default async function TiendaJuegoPage() {
  const user = await requireUser();
  const gate = pathGate(user, "tienda");
  if (gate) return <PathLocked step={gate} lessons={learnedOf(user.id).lessons} />;
  const team = ensureMember(user);
  const open = unlocksOf(user);
  const coins = balanceOf(user.id);
  const rescue = rescueOffer(user.id);
  const day = new Date().toISOString().slice(0, 10);
  const card = playerCard(user.id)!;
  return (
    <div className="space-y-8">
      <VmNav current="tienda" team={team} coins={coins} shop cards={open.personajes} />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-[40px] font-semibold leading-none tracking-[-0.04em] sm:text-[48px]">Tienda</h1>
        <p className="text-[14px] text-white/50">Todo con monedas de la escuela, nunca con dinero real.</p>
      </div>
      <VmStore
        chars={shopCatalog(user.id)}
        coins={coins}
        prices={{
          pack: PACK_PRICE,
          big: BIG_PACK,
          gold: GOLD_PACK_PRICE,
          extra: { price: EXTRA_ATTACK_PRICE, bought: extraToday(user.id).bought, max: MAX_EXTRA_BUY },
          protector: { price: PROTECTOR_PRICE, have: protectorsOf(user.id), max: MAX_PROTECTORS },
          off: DEAL_OFF,
        }}
      />

      {/* Gratis y para tu racha */}
      <section id="gratis" className="grid scroll-mt-40 gap-6 lg:grid-cols-[1.4fr_1fr]">
        <FreeChest serverNow={serverTime()} readyAt={chestReadyAt(user.id)} odds={CHEST_ODDS} hours={chestHours()} />
        <div className="flex flex-col justify-between gap-4 rounded-[26px] bg-white/[.05] p-6 ring-1 ring-white/10">
          <div>
            <p className="text-[34px]">🛟</p>
            <h2 className="mt-1 text-[20px] font-semibold">Rescate de racha</h2>
            <p className="mt-1 text-[15px] text-white/65">¿Un día sin entrar? Recupéralo y tu racha 🔥 sigue entera.</p>
          </div>
          {rescue ? (
            <RescueButton price={RESCUE_PRICE} canAfford={coins >= RESCUE_PRICE} streak={rescue.streak} />
          ) : (
            <p className="flex items-center gap-1 text-[14px] text-white/50">
              Aparece cuando te saltas un día. Cuesta {RESCUE_PRICE} <Coin size={13} />.
            </p>
          )}
        </div>
      </section>

      {/* Para lucir: solo se ve, no da ventaja */}
      <section id="lucir" className="scroll-mt-40 space-y-4">
        <h2 className="text-[26px] font-semibold tracking-[-0.02em]">🛍️ Para lucir</h2>
        <MarketBoard
          items={ITEMS}
          owned={[...ownedItems(user.id)]}
          equipped={equipped(user.id)}
          balance={coins}
          deal={dealOf(day)}
          prices={Object.fromEntries(ITEMS.map((i) => [i.id, priceOf(i, day)]))}
          me={{
            name: user.name,
            avatar: card.avatar,
            card: { name: card.name, avatar: card.avatar, media: card.media, tier: card.tier, role: card.role, stats: card.stats, design: null, level: card.level, badge: card.badge },
          }}
        />
        <p className="text-[14px] text-white/50">Lo de «Para lucir» es solo para que se vea: no da ventaja en el juego.</p>
      </section>

      <p className="text-center text-[14px] text-white/45">
        ¿Tienes repetidos? Véndelos desde Personajes: común {SELL_PRICE.comun} · plata {SELL_PRICE.plata} · oro {SELL_PRICE.oro} monedas.
      </p>
    </div>
  );
}
