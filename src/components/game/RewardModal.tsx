"use client";

import Modal from "@/components/Modal";
import type { PackDrop } from "@/lib/rewards/coin-actions";

/** Ventana de premio: el texto y, si era un sobre, las copias que han salido. */
export default function RewardModal({ title, text, drops, onClose }: { title: string; text: string; drops: PackDrop[]; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <ul className="space-y-1.5 text-center">
        {text.split("\n").map((line, i) => (
          <li key={i} className="text-[17px] font-medium">
            {line}
          </li>
        ))}
      </ul>
      {drops.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          {drops.map((d, i) => (
            <div key={i} className="cr-appear w-[84px] text-center" style={{ animationDelay: `${i * 90}ms` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={d.image ?? ""}
                alt=""
                className={`h-[110px] w-[84px] rounded-xl object-cover shadow ${d.rarity === "oro" ? "ring-2 ring-[#ffc928]" : d.rarity === "plata" ? "ring-2 ring-[#b9c4d4]" : ""}`}
                style={{ objectPosition: `50% ${d.focus}%` }}
              />
              <p className="mt-1 line-clamp-2 text-[11px] font-semibold leading-tight">{d.name}</p>
              <p className="text-[11px] text-mute">
                {d.need ? `${d.copies}/${d.need} copias` : "nivel máx."}
              </p>
            </div>
          ))}
        </div>
      )}
      <div className="mt-6 text-center">
        <button onClick={onClose} className="rounded-full bg-ink px-7 py-2.5 font-medium text-white hover:bg-black">
          ¡Genial!
        </button>
      </div>
    </Modal>
  );
}
