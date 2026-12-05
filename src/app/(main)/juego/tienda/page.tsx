import Link from "next/link";
import { redirect } from "next/navigation";
import VmNav from "@/components/vm/VmNav";
import VmShop from "@/components/vm/VmShop";
import { requireUser } from "@/lib/auth";
import { balanceOf } from "@/lib/coins";
import { ensureMember, unlocksOf } from "@/lib/vm";
import { BUY_PRICE, MAX_PROTECTORS, PACK_PRICE, PROTECTOR_PRICE, protectorsOf } from "@/lib/vm-cards";
import { SELL_PRICE } from "@/lib/vm-rules";

export const metadata = { title: "Tienda" };

/** La tienda del juego: sobres con monedas, y comprar o vender copias. Se abre cuando cae tu primer país. */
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
        <p className="mt-3 text-[17px] text-white/60">Todo se compra con monedas de la escuela. Nunca con dinero real.</p>
      </div>
      <section className="rounded-[28px] bg-[linear-gradient(120deg,#1b2a55,#3b1d6e)] p-7 ring-1 ring-white/15">
        <h2 className="text-[26px] font-semibold">🎁 Sobre</h2>
        <p className="mt-2 max-w-[520px] text-[16px] text-white/70">
          Una copia de tus personajes, monedas o, con suerte, un Oro ✨ o una Leyenda 🌟 de cualquier personaje. Si abres 50 sin Leyenda, el siguiente la trae seguro.
        </p>
        <div className="mt-6">
          <VmShop price={PACK_PRICE} coins={coins} protector={{ price: PROTECTOR_PRICE, have: protectorsOf(user.id), max: MAX_PROTECTORS }} />
        </div>
      </section>
      <section className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-[24px] bg-white/[.05] p-6 ring-1 ring-white/10">
          <h2 className="text-[20px] font-semibold">Vender repetidos</h2>
          <p className="mt-2 text-[15px] text-white/65">
            Común {SELL_PRICE.comun} · plata {SELL_PRICE.plata} · oro {SELL_PRICE.oro} monedas. Tu última copia, las Leyendas y los personajes con candado no se venden.
          </p>
        </div>
        <div className="rounded-[24px] bg-white/[.05] p-6 ring-1 ring-white/10">
          <h2 className="text-[20px] font-semibold">Comprar copias</h2>
          <p className="mt-2 text-[15px] text-white/65">
            De personajes que ya tienes, para subirlos de nivel: común {BUY_PRICE.comun} · plata {BUY_PRICE.plata} · oro {BUY_PRICE.oro}.
          </p>
        </div>
      </section>
      {open.personajes && (
        <p className="text-center text-[15px] text-white/60">
          Para vender o comprar copias, toca un personaje en{" "}
          <Link href="/juego/personajes" className="text-white underline">
            Personajes
          </Link>
          .
        </p>
      )}
    </div>
  );
}
