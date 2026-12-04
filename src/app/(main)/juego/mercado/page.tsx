import Link from "next/link";
import Coin from "@/components/coins/Coin";
import MarketBoard from "@/components/club/MarketBoard";
import GameScreen from "@/components/game/GameScreen";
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
    <GameScreen
      compact
      eyebrow="Para lucir"
      title="Mercado"
      aside={
        <Link href="/tienda" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[15px] font-semibold hover:bg-white/20">
          <Coin size={18} /> {balance}
        </Link>
      }
    >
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
    </GameScreen>
  );
}
