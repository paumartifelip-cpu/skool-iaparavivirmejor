import Link from "next/link";
import { redirect } from "next/navigation";
import RollBox, { type NumberRow } from "@/components/game/RollBox";
import { requireUser } from "@/lib/auth";
import { serverTime } from "@/lib/coins";
import { myGameCards, rollClock } from "@/lib/game";
import { chanceText, PAY, rollPay } from "@/lib/game-rules";

export const metadata = { title: "Probar la tirada" };

/** Solo para el administrador: enseña cómo es la tirada con tus cromos, sin cobrar nada. */
export default async function TiradaDemoPage() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/juego");
  const mine = myGameCards(user.id);
  const numbers: NumberRow[] = Array.from({ length: 11 }, (_, i) => i + 2).map((n) => ({
    n,
    chance: chanceText(n),
    pay: PAY[n],
    cards: mine
      .filter((c) => c.dice === n)
      .map((c) => ({ id: c.id, name: c.name, image: c.image, focus: c.focus, pay: rollPay(c.dice, c.level, c.holo, c.mult) })),
  }));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ffe08a] bg-[#fff8dc] px-5 py-3 text-[15px]">
        <span>
          🧪 <b>Modo prueba:</b> así verán la tirada los miembros. Aquí no se cobra nada y puedes tirar las veces que quieras.
        </span>
        <Link href="/juego" className="font-semibold text-[#0071e3] hover:underline">
          Volver al juego
        </Link>
      </div>
      <RollBox demo serverNow={serverTime()} nextAt={rollClock().nextAt} out seen={false} today={null} numbers={numbers} recent={[]} />
    </div>
  );
}
