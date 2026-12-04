import Link from "next/link";
import Coin from "@/components/coins/Coin";
import MarketBoard from "@/components/club/MarketBoard";
import { requireUser } from "@/lib/auth";
import { balanceOf } from "@/lib/coins";
import { equipped, ownedItems } from "@/lib/market";
import { dealOf, ITEMS, priceOf } from "@/lib/market-items";
import { playerCard } from "@/lib/player-card";

export const metadata = { title: "Mercado" };

export default async function MercadoPage() {
  const user = await requireUser();
  const day = new Date().toISOString().slice(0, 10);
  const card = playerCard(user.id)!;
  const balance = balanceOf(user.id);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/juego" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-1.5 text-[14px] font-medium text-white/85 backdrop-blur hover:bg-white/20">
          <span className="text-[18px] leading-none">‹</span> Juego
        </Link>
        <Link href="/tienda" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-[15px] font-semibold hover:bg-white/20">
          <Coin size={18} /> {balance}
        </Link>
      </div>
      <MarketBoard
        items={ITEMS}
        owned={[...ownedItems(user.id)]}
        equipped={equipped(user.id)}
        balance={balance}
        deal={dealOf(day)}
        prices={Object.fromEntries(ITEMS.map((i) => [i.id, priceOf(i, day)]))}
        me={{
          name: user.name,
          avatar: card.avatar,
          card: { name: card.name, avatar: card.avatar, media: card.media, tier: card.tier, role: card.role, stats: card.stats, design: null, level: card.level, badge: card.badge },
        }}
      />
      <p className="border-t border-white/10 pt-6 text-[14px] text-white/50">
        Todo lo del mercado es para lucir: no da ventaja en el juego. Se paga con monedas ganadas aprendiendo, nunca con dinero.
      </p>
    </div>
  );
}
