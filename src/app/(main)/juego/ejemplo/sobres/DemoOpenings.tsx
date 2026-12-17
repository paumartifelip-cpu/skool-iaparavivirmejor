"use client";

import { useRef, useState } from "react";
import ChestReveal, { type ChestPrize } from "@/components/rewards/coins/ChestReveal";
import VmPackReveal, { type Drop } from "@/components/vm/VmPackReveal";
import { coinFly, fireworks, haptic, rain, sounds } from "@/lib/core/fx";

export type Demo = { group: "sobre" | "cofre"; label: string; drop?: Drop; prize?: ChestPrize };

/** Los botones de prueba: cada uno abre su animación con un premio inventado. */
export default function DemoOpenings({ demos }: { demos: Demo[] }) {
  const [pack, setPack] = useState<{ n: number; drop: Drop } | null>(null);
  const [chest, setChest] = useState<{ n: number; prize: ChestPrize | null } | null>(null);
  const seq = useRef(0); // cada apertura, un número nuevo (así se reinicia la animación)

  function openChest(prize: ChestPrize) {
    const n = ++seq.current;
    setChest({ n, prize: null });
    sounds.drumroll(1.9);
    sounds.riser(1.9);
    haptic([10, 50, 10, 50, 10, 50]);
    // Igual que el de verdad: unos 2 segundos temblando y luego se abre
    setTimeout(() => {
      setChest((c) => (c?.n === n ? { n, prize } : c));
      sounds.impact();
      if (prize.kind === "personaje") {
        sounds.legendary();
        rain(["✨", "⭐", "coin"], 50, 3000);
        setTimeout(() => fireworks(8), 400);
      } else if (prize.kind === "sobre") {
        sounds.fanfare();
        rain(["🎁", "✨"], 30);
        setTimeout(() => fireworks(4), 400);
      } else {
        sounds.coins();
        coinFly(null, prize.coins);
      }
    }, 2000);
  }

  return (
    <>
      {pack && <VmPackReveal key={pack.n} drop={pack.drop} onClose={() => setPack(null)} />}
      {chest && <ChestReveal key={chest.n} prize={chest.prize} next="4 h 00 min" onClose={() => setChest(null)} />}
      {(["sobre", "cofre"] as const).map((g) => (
        <section key={g}>
          <h2 className="text-[22px] font-semibold">{g === "sobre" ? "Abrir un sobre" : "Abrir el cofre gratis"}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {demos
              .filter((d) => d.group === g)
              .map((d) => (
                <button
                  key={d.label}
                  type="button"
                  onClick={() => (d.drop ? setPack({ n: ++seq.current, drop: d.drop }) : d.prize && openChest(d.prize))}
                  className="rounded-[20px] bg-white/[.06] p-5 text-left text-[16px] font-semibold ring-1 ring-white/15 transition hover:bg-white/10"
                >
                  {d.label}
                </button>
              ))}
          </div>
        </section>
      ))}
    </>
  );
}
