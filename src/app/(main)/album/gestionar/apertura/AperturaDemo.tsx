"use client";

import { useState } from "react";
import UnlockCelebration from "@/components/layout/UnlockCelebration";

export type DemoCard = { name: string; image: string | null; focus: number; rarity: string; courseTitle: string };

const LABEL: Record<string, string> = { comun: "Personaje normal", plata: "Personaje de plata", oro: "Personaje de oro" };

export default function AperturaDemo({ cards }: { cards: DemoCard[] }) {
  const [open, setOpen] = useState<DemoCard | null>(null);
  const [run, setRun] = useState(0);
  return (
    <>
      <div className="flex flex-wrap gap-3">
        {cards.map((c) => (
          <button
            key={c.rarity}
            onClick={() => {
              setRun((n) => n + 1);
              setOpen(c);
            }}
            className="rounded-full bg-ink px-5 py-3 text-[15px] font-semibold text-white hover:opacity-90"
          >
            🎴 {LABEL[c.rarity] ?? c.rarity} · {c.name}
          </button>
        ))}
      </div>
      {open && <UnlockCelebration key={run} result={{ unlockedId: "demo", card: open }} onClose={() => setOpen(null)} />}
    </>
  );
}
