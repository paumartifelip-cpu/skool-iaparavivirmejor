import Link from "next/link";
import GameScreen from "@/components/game/GameScreen";
import Locked from "@/components/game/Locked";
import RollBox, { type NumberRow } from "@/components/game/RollBox";
import { requireUser } from "@/lib/auth";
import { serverTime } from "@/lib/coins";
import { hitsFor, myGameCards, recentRolls, rerollState, settleMissedRolls, todayRoll, wonOn } from "@/lib/game";
import { weekEvent } from "@/lib/game-events";
import { features } from "@/lib/game-features";
import { chanceText, PAY, rollPay } from "@/lib/game-rules";

export const metadata = { title: "La tirada" };

export default async function TiradaPage() {
  const user = await requireUser();
  settleMissedRolls(user.id);
  const F = features(user);
  const steps: [string, string][] = [
    ["Cada cromo tiene un número", "Del 2 al 12. Los tuyos están abajo, en «Tus números»."],
    ["A las 20:00 salen 2 dados", "La escuela los tira para todos a la vez."],
    ["Si suman tu número, cobras", "El 2 y el 12 salen poco y pagan mucho. El 7 sale mucho y paga poco."],
  ];
  if (!F.tirada.open)
    return (
      <GameScreen eyebrow="Cada día a las 20:00" title="La tirada" steps={steps}>
        <Locked f={F.tirada} />
      </GameScreen>
    );
  const now = serverTime();
  const t = todayRoll(user.id);
  const mine = myGameCards(user.id);
  const ev = weekEvent();
  const numbers: NumberRow[] = Array.from({ length: 11 }, (_, i) => i + 2).map((n) => ({
    n,
    chance: chanceText(n),
    pay: PAY[n],
    cards: mine
      .filter((c) => c.dice === n)
      .map((c) => ({ id: c.id, name: c.name, image: c.image, focus: c.focus, pay: rollPay(c.dice, c.level, c.holo, c.mult) })),
  }));
  const today =
    t.roll && t.seen
      ? {
          d1: t.roll.d1,
          d2: t.roll.d2,
          sum: t.roll.sum,
          total: t.total,
          consolation: t.consolation,
          hits: hitsFor(user.id, t.roll).map((h) => ({
            id: h.id,
            name: h.name,
            image: h.image,
            focus: h.focus,
            level: h.level,
            holo: h.holo,
            mult: h.mult,
            pay: h.pay,
            single: h.single,
            event: h.event,
          })),
        }
      : null;
  const recent = recentRolls(7).filter((r) => !(r.day === t.today && !t.seen));
  return (
    <GameScreen eyebrow="Cada día a las 20:00" title="La tirada" steps={steps}>
      {user.role === "admin" && (
        <p className="-mb-4 text-right text-[13px]">
          <Link href="/juego/demo" className="text-[#5eb0ff] hover:underline">
            Probar una tirada de ensayo (solo administrador)
          </Link>
        </p>
      )}
      <RollBox
        key={`${t.today}-${t.out}-${t.seen}`}
        serverNow={now}
        nextAt={t.nextAt}
        out={t.out}
        seen={t.seen}
        today={today}
        numbers={numbers}
        recent={recent.map((r) => ({ day: r.day, sum: r.sum, won: wonOn(user.id, r.day) }))}
        reroll={F.ciudad.open ? rerollState(user.id) : null}
        eventNote={
          ev.code === "dados"
            ? "Esta semana, dados dobles: la tirada paga ×2"
            : ev.code === "familia" && ev.shelf
              ? `Esta semana, la familia «${ev.shelf}» cobra ×2`
              : null
        }
      />
    </GameScreen>
  );
}
