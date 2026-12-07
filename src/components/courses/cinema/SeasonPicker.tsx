"use client";

import { useState } from "react";

/** Episodios por temporada (cada módulo del curso es una temporada). */
export default function SeasonPicker({ seasons, initial }: { seasons: { title: string; body: React.ReactNode }[]; initial: number }) {
  const [i, setI] = useState(initial);
  const current = seasons[i] ?? seasons[0];
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">Episodios</h2>
        {seasons.length > 1 && (
          <select
            value={i}
            onChange={(e) => setI(Number(e.target.value))}
            className="max-w-full rounded border border-white/40 bg-[#242424] px-4 py-2.5 text-[16px] font-bold text-white outline-none focus:border-white"
            aria-label="Temporada"
          >
            {seasons.map((s, n) => (
              <option key={n} value={n}>
                Temporada {n + 1}: {s.title}
              </option>
            ))}
          </select>
        )}
      </div>
      {seasons.length > 1 && <p className="mb-3 text-[15px] font-bold text-white/80">Temporada {i + 1}: {current?.title}</p>}
      {current?.body}
    </div>
  );
}
