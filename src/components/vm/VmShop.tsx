"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { vmBuyPack, vmBuyProtector } from "@/lib/client-actions";
import { sounds } from "@/lib/fx";

/** Comprar un sobre con monedas (nunca con dinero real). */
export default function VmShop({ price, coins, protector }: { price: number; coins: number; protector?: { price: number; have: number; max: number } }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <button
        type="button"
        disabled={pending || coins < price}
        onClick={() =>
          start(async () => {
            try {
              await vmBuyPack();
              sounds.coins();
              setMsg("¡Sobre comprado! Ábrelo en Personajes.");
              router.refresh();
            } catch (e) {
              setMsg((e as Error).message);
            }
          })
        }
        className="rounded-full vm-white px-8 py-3.5 text-[16px] font-semibold transition hover:scale-[1.03] disabled:bg-white/20 disabled:text-white/50"
      >
        Comprar sobre · {price}
      </button>
      {protector && (
        <button
          type="button"
          disabled={pending || coins < protector.price || protector.have >= protector.max}
          onClick={() =>
            start(async () => {
              try {
                await vmBuyProtector();
                sounds.coins();
                setMsg("🛡️ Protector guardado: si un día no juegas, tu racha sigue.");
                router.refresh();
              } catch (e) {
                setMsg((e as Error).message);
              }
            })
          }
          className="ml-3 rounded-full bg-white/10 px-6 py-3.5 text-[16px] font-medium transition hover:bg-white/20 disabled:opacity-40"
        >
          🛡️ Protector de racha · {protector.price} ({protector.have}/{protector.max})
        </button>
      )}
      {msg && <p className="mt-3 text-[15px] text-white/75">{msg}</p>}
    </div>
  );
}
