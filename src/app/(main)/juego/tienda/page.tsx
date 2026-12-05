import { redirect } from "next/navigation";
import VmNav from "@/components/vm/VmNav";
import VmStore from "@/components/vm/VmStore";
import { requireUser } from "@/lib/auth";
import { balanceOf } from "@/lib/coins";
import { ensureMember, extraToday, unlocksOf } from "@/lib/vm";
import { MAX_PROTECTORS, PACK_PRICE, PROTECTOR_PRICE, protectorsOf, shopCatalog } from "@/lib/vm-cards";
import { BIG_PACK, DEAL_OFF, EXTRA_ATTACK_PRICE, GOLD_PACK_PRICE, MAX_EXTRA_BUY, SELL_PRICE } from "@/lib/vm-rules";

export const metadata = { title: "Tienda" };

/** La tienda del juego: ofertas del día, sobres, ventajas y todos los personajes. Se abre cuando cae tu primer país. */
export default async function TiendaJuegoPage() {
  const user = await requireUser();
  const team = ensureMember(user);
  const open = unlocksOf(user);
  if (!open.tienda) redirect("/juego");
  const coins = balanceOf(user.id);
  return (
    <div className="space-y-10">
      <VmNav current="tienda" team={team} coins={coins} shop cards={open.personajes} />
      <div>
        <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45">Tienda</p>
        <h1 className="mt-2 text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[56px]">Gasta tus monedas</h1>
        <p className="mt-3 text-[17px] text-white/60">Todos los personajes, sobres y ventajas. Todo con monedas de la escuela, nunca con dinero real.</p>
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
      <p className="text-center text-[14px] text-white/45">
        ¿Tienes repetidos? Véndelos desde Personajes: común {SELL_PRICE.comun} · plata {SELL_PRICE.plata} · oro {SELL_PRICE.oro} monedas.
      </p>
    </div>
  );
}
