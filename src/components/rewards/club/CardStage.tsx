"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DESIGNS, lookFor, TIERS } from "@/lib/rewards/card-designs";
import { equipItem, seeCard } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import PlayerCardView, { type PlayerCardData } from "@/components/rewards/club/PlayerCardView";
import Walkout from "@/components/rewards/club/Walkout";

/**
 * Tu carta en grande. Si tu media ha subido desde la última vez (o es la primera vez que la ves),
 * sale con «la salida». Debajo, los diseños que tienes para ponértelos.
 */
export default function CardStage({
  card,
  seen,
  designs,
  star,
}: {
  card: PlayerCardData;
  seen: number;
  designs: string[];
  star: boolean;
}) {
  const router = useRouter();
  // Si has subido de rango (o es la primera vez), sale con «la salida»
  const [show, setShow] = useState(card.media > seen);
  const [pending, start] = useTransition();

  function done() {
    setShow(false);
    seeCard().catch(() => {});
  }

  function wear(ref: string | null) {
    sounds.pop();
    start(async () => {
      try {
        await equipItem("design", ref);
        router.refresh();
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  const look = lookFor(card.tier, card.design);
  const clues =
    seen === 0
      ? [
          { small: "Por primera vez", big: "Tu ficha" },
          { small: "Tu estilo", big: card.role },
          { small: "Categoría", big: TIERS[card.tier].name },
        ]
      : [
          { small: "Has subido de rango", big: `${seen} → ${card.media}` },
          { small: "Tu estilo", big: card.role },
          { small: "Categoría", big: TIERS[card.tier].name },
        ];

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="cr-float">
        <PlayerCardView card={card} size="lg" />
      </div>
      {(designs.length > 0 || star) && (
        <div className="flex flex-wrap justify-center gap-2">
          <Swatch label={TIERS[card.tier].name} bg={TIERS[card.tier].bg} on={!card.design} disabled={pending || star} onClick={() => wear(null)} />
          {designs.map((d) => (
            <Swatch key={d} label={DESIGNS[d as keyof typeof DESIGNS]?.name ?? d} bg={DESIGNS[d as keyof typeof DESIGNS]?.bg ?? "#333"} on={card.design === d} disabled={pending || star} onClick={() => wear(d)} />
          ))}
        </div>
      )}
      {star && <p className="text-center text-[14px] text-[#ffd76a]">⭐ Esta semana llevas la ficha de alumno de la semana.</p>}
      {show && (
        <Walkout color={look.glow} clues={clues} onDone={done} doneLabel="¡Vamos!">
          <PlayerCardView card={card} size="lg" />
        </Walkout>
      )}
    </div>
  );
}

function Swatch({ label, bg, on, disabled, onClick }: { label: string; bg: string; on: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || on}
      className={`flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-[13px] font-semibold transition ${
        on ? "game-cta" : "bg-white/10 text-white/85 hover:bg-white/20"
      } disabled:cursor-default`}
    >
      <span className="h-6 w-6 rounded-full ring-1 ring-white/30" style={{ background: bg }} />
      {label}
    </button>
  );
}
