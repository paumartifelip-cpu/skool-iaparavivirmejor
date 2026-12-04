"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Coin from "@/components/coins/Coin";
import { PackOpening } from "@/components/coins/PackShop";
import type { PackDrop } from "@/lib/card-power";
import { claimWeeklyReward } from "@/lib/client-actions";
import { sounds } from "@/lib/fx";
import Walkout from "./Walkout";

type League = { name: string; emoji: string; color: string };

const PACKS = {
  normal: { id: "normal", name: "Sobre normal", emoji: "🎴", price: 0, cards: 3, odds: {} },
  grande: { id: "grande", name: "Sobre grande", emoji: "🎁", price: 0, cards: 8, odds: {} },
};

/** Recompensas de la semana: el lunes recoges lo que te toca según la liga en la que acabaste. */
export default function WeeklyReward({
  league,
  coins,
  pack,
  claimed,
  available,
}: {
  league: League;
  coins: number;
  pack: "normal" | "grande" | null;
  claimed: boolean;
  available: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [got, setGot] = useState<{ coins: number; drops: PackDrop[]; pack: "normal" | "grande" | null } | null>(null);
  const [phase, setPhase] = useState<"walkout" | "pack" | null>(null);

  function claim() {
    sounds.pop();
    start(async () => {
      try {
        const r = await claimWeeklyReward();
        setGot({ coins: r.coins, drops: r.drops, pack: r.pack });
        setPhase("walkout");
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  function afterWalkout() {
    if (got?.drops.length && got.pack) setPhase("pack");
    else finish();
  }
  function finish() {
    setPhase(null);
    setGot(null);
    router.refresh();
  }

  return (
    <>
      <div className="relative overflow-hidden rounded-[32px] p-8 ring-1 ring-white/10 sm:p-10" style={{ background: `radial-gradient(circle at 80% 30%, ${league.color}88 0%, #0b0d1f 65%)` }}>
        <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-white/70">Recompensas de la semana</p>
            <h2 className="mt-2 text-[36px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[46px]">
              {claimed ? "Ya las has recogido" : available ? `Acabaste en liga ${league.name}` : "Esta semana empieza tu liga"}
            </h2>
            <p className="mt-3 text-[17px] text-white/75">
              {claimed
                ? "El lunes que viene tendrás más. Cuanto más alta acabe tu liga, mejor es el premio."
                : available
                  ? `Te esperan ${coins} monedas${pack ? ` y un ${pack === "grande" ? "sobre grande" : "sobre"}` : ""}.`
                  : "Gana monedas aprendiendo esta semana y el lunes recogerás tu premio según tu liga."}
            </p>
            {available && (
              <button onClick={claim} disabled={pending} className="game-cta mt-6 rounded-full px-7 py-3 text-[17px] font-semibold shadow-[0_10px_40px_rgba(255,255,255,.25)] transition hover:scale-[1.03] disabled:opacity-50">
                {pending ? "Abriendo…" : "Recoger ›"}
              </button>
            )}
          </div>
          <span className={`text-[120px] leading-none drop-shadow-[0_20px_50px_rgba(0,0,0,.5)] ${available ? "cr-float" : "opacity-60"}`}>{league.emoji}</span>
        </div>
      </div>

      {phase === "walkout" && got && (
        <Walkout
          color={league.color}
          clues={[
            { small: "La semana pasada acabaste en", big: `Liga ${league.name}` },
            { small: "Tu premio", big: `${got.coins} monedas${got.drops.length ? " + sobre" : ""}` },
          ]}
          onDone={afterWalkout}
          doneLabel={got.drops.length ? "Abrir el sobre" : "¡Genial!"}
        >
          <div className="text-center">
            <p className="text-[120px] leading-none">{league.emoji}</p>
            <p className="mt-4 text-[64px] font-black text-[#ffd76a]">
              +{got.coins} <Coin size={52} />
            </p>
          </div>
        </Walkout>
      )}
      {phase === "pack" && got?.pack && <PackOpening pack={PACKS[got.pack]} drops={got.drops} onClose={finish} />}
    </>
  );
}
