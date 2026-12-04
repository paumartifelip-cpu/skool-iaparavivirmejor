"use client";

import Link from "next/link";
import { sounds } from "@/lib/fx";

export type CategoryTile = { id: string; name: string; emoji: string; posts: number; href: string; active: boolean };

const BG = [
  "linear-gradient(160deg,#0a84ff,#0b3a9b)",
  "linear-gradient(160deg,#ff375f,#a3123a)",
  "linear-gradient(160deg,#30d158,#0b6b3a)",
  "linear-gradient(160deg,#ff9f0a,#b35600)",
  "linear-gradient(160deg,#bf5af2,#5a1a8f)",
  "linear-gradient(160deg,#64d2ff,#0b6b8f)",
  "linear-gradient(160deg,#ffd60a,#b38600)",
];

/** Temas de la comunidad como fila de carátulas: al pasar se iluminan y suenan, como en la consola. */
export default function CategoryRow({ tiles }: { tiles: CategoryTile[] }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 pb-6 pt-3 [scrollbar-width:none]">
      <div className="flex w-max gap-4">
        {tiles.map((t, i) => (
          <Link
            key={t.id || "todo"}
            href={t.href}
            scroll={false}
            onMouseEnter={() => sounds.pop()}
            data-on={t.active}
            className="game-tile community-tile relative block h-[150px] w-[150px] shrink-0 overflow-hidden rounded-[24px] text-white sm:h-[168px] sm:w-[168px]"
            style={{ background: t.id ? BG[i % BG.length] : "linear-gradient(160deg,#1d1d1f,#3a3a3c)" }}
          >
            <span className="absolute inset-x-0 top-[14%] text-center text-[54px] drop-shadow-[0_10px_24px_rgba(0,0,0,.35)]">{t.emoji}</span>
            <span className="absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,transparent,rgba(0,0,0,.45))] p-3.5">
              <b className="block truncate text-[16px] leading-tight">{t.name}</b>
              <span className="text-[12px] text-white/80">
                {t.posts} {t.posts === 1 ? "publicación" : "publicaciones"}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
