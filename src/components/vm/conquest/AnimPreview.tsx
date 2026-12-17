"use client";

import { useState } from "react";
import { coinFly, sounds } from "@/lib/core/fx";
import { TEAM_IDS, TEAMS, type TeamId } from "@/lib/game/vm-rules";
import WORLD_DATA from "@/lib/game/world-data.json";
import type { Country } from "@/lib/game/world-rules";
import ConquestShow from "./ConquestShow";

const WORLD = WORLD_DATA as Country[];

/** Panel de prueba (solo administradores): cada país con su celebración y las monedas nuevas. */
export default function AnimPreview({ custom, start, team: team0 }: { custom: string[]; start: string | null; team: TeamId }) {
  const [show, setShow] = useState<string | null>(start);
  const [team, setTeam] = useState<TeamId>(team0);
  const [n, setN] = useState(0);
  const others = WORLD.filter((c) => !custom.includes(c.id)).sort((a, b) => a.name.localeCompare(b.name, "es"));
  const btn = "rounded-full bg-white/10 px-4 py-2 text-[15px] font-semibold ring-1 ring-white/15 hover:bg-white/20";
  return (
    <div className="space-y-10 py-6">
      <div>
        <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45">Administración</p>
        <h1 className="mt-2 text-[40px] font-semibold tracking-[-0.04em]">Animaciones del juego</h1>
      </div>
      <section>
        <h2 className="text-[22px] font-semibold">Monedas</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            data-test="coins-fly"
            className={btn}
            onClick={(e) => {
              sounds.coins();
              coinFly(e.currentTarget, 25);
            }}
          >
            +25 monedas (vuelan al contador)
          </button>
          <button
            type="button"
            data-test="coins-pop"
            className={btn}
            onClick={() => {
              sounds.coins();
              document.querySelectorAll<HTMLElement>("[data-coin-target]").forEach((el) => el.removeAttribute("data-coin-target"));
              coinFly(null, 40);
            }}
          >
            +40 monedas (sin contador a la vista)
          </button>
        </div>
      </section>
      <section>
        <h2 className="text-[22px] font-semibold">País conquistado</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {TEAM_IDS.map((t) => (
            <button key={t} type="button" onClick={() => setTeam(t)} className={`${btn} ${t === team ? "!bg-white !text-black" : ""}`}>
              Equipo {TEAMS[t].name}
            </button>
          ))}
        </div>
        <p className="mt-5 text-[15px] text-white/60">Con dibujos propios ({custom.length})</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {custom.map((id) => (
            <button key={id} type="button" data-pais={id} className={btn} onClick={() => (setShow(id), setN((x) => x + 1))}>
              {WORLD.find((c) => c.id === id)?.name ?? id}
            </button>
          ))}
        </div>
        <p className="mt-5 text-[15px] text-white/60">Los demás (colores de su continente, brújula y montañas)</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {others.map((c) => (
            <button key={c.id} type="button" data-pais={c.id} className="rounded-full bg-white/5 px-3 py-1 text-[13px] hover:bg-white/15" onClick={() => (setShow(c.id), setN((x) => x + 1))}>
              {c.name}
            </button>
          ))}
        </div>
      </section>
      {show && <ConquestShow key={`${show}-${n}-${team}`} country={show} team={team} onDone={() => setShow(null)} />}
    </div>
  );
}
