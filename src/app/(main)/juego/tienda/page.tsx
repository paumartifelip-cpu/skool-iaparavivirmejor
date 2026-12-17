import PathLocked, { PathPreviewNote } from "@/components/game/PathLocked";
import { pathGate } from "@/lib/game/game-path";
import VmStore from "@/components/vm/VmStore";
import { requireUser } from "@/lib/auth/auth";
import { balanceOf } from "@/lib/rewards/coins";
import { extraToday } from "@/lib/game/vm";
import { MAX_PROTECTORS, PACK_PRICE, PROTECTOR_PRICE, protectorsOf, shopCatalog, unopenedPacks } from "@/lib/game/vm-cards";
import { BIG_PACK, DEAL_OFF, EXTRA_ATTACK_PRICE, GOLD_PACK_PRICE, MAX_EXTRA_BUY } from "@/lib/game/vm-rules";

export const metadata = { title: "Tienda" };

/** La única tienda de la escuela: sobres por abrir, personajes, sobres y ventajas. (El cofre gratis y el rescate de racha, en Objetivos.) */
export default async function TiendaJuegoPage() {
  const user = await requireUser();
  // Todo a la vez (son solo lecturas): si la tienda está cerrada, simplemente no se usa
  const [gate, coins, chars, extra, protectors, packs] = await Promise.all([
    pathGate(user, "tienda"),
    balanceOf(user.id),
    shopCatalog(user.id),
    extraToday(user.id),
    protectorsOf(user.id),
    unopenedPacks(user.id),
  ]);
  // En el recorrido se enseña por dentro aunque esté cerrada (con un aviso); fuera de él, el candado
  const touring = (user.tour_step ?? 99) < 99;
  if (gate && !touring) return <PathLocked step={gate} />;
  return (
    <div data-tour-spot="juego-sub" className="space-y-8 max-sm:space-y-4">
      {gate && <PathPreviewNote step={gate} />}
      <div className="pc-hide flex flex-wrap items-end justify-between gap-2 max-sm:hidden">
        <h1 className="max-sm:!text-[24px] text-[40px] font-semibold leading-none tracking-[-0.04em] sm:text-[48px]">Tienda</h1>
        <p className="text-[14px] text-white/50 max-sm:hidden">Todo con monedas de la escuela, nunca con dinero real.</p>
      </div>
      <VmStore
        chars={chars}
        coins={coins}
        packs={packs}
        prices={{
          pack: PACK_PRICE,
          big: BIG_PACK,
          gold: GOLD_PACK_PRICE,
          extra: { price: EXTRA_ATTACK_PRICE, bought: extra.bought, max: MAX_EXTRA_BUY },
          protector: { price: PROTECTOR_PRICE, have: protectors, max: MAX_PROTECTORS },
          off: DEAL_OFF,
        }}
      />

      {/* El cofre gratis y el rescate de racha están en Objetivos (Cada día). */}

      {/* «Para lucir» (marcos, colores de nombre, insignias…) está escondido de momento: el código sigue en MarketBoard.tsx. */}
    </div>
  );
}
