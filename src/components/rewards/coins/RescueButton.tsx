"use client";

import Coin from "@/components/rewards/coins/Coin";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { buyRescue } from "@/lib/core/client-actions";
import { fireworks, haptic, sounds } from "@/lib/core/fx";

export default function RescueButton({
  price,
  canAfford,
  streak,
}: {
  price: number;
  canAfford: boolean;
  streak: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      disabled={!canAfford || pending}
      onClick={() => {
        if (
          !confirm(
            `¿Gastar ${price} monedas para recuperar tu racha de ${streak} días?`,
          )
        )
          return;
        start(async () => {
          try {
            const r = await buyRescue();
            sounds.fanfare();
            haptic([20, 40, 60]);
            fireworks(4);
            alert(
              `🔥 ¡Racha rescatada! Vuelves a tener ${r.streak} días seguidos.`,
            );
            router.refresh();
          } catch (e) {
            alert((e as Error).message);
          }
        });
      }}
      className="rounded-full bg-[#e8590c] px-4 py-2 text-sm max-sm:min-h-14 max-sm:w-full max-sm:!text-[18px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
    >
      {pending
        ? "Comprando…"
        : canAfford
          ? "Comprar · "
          : "Te faltan monedas · "}
      {!pending && (
        <>
          {price} <Coin />
        </>
      )}
    </button>
  );
}
