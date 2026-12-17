"use client";

import { useEffect, useRef } from "react";
import { haptic, sounds } from "@/lib/core/fx";
import WORLD_DATA from "@/lib/game/world-data.json";
import type { Country } from "@/lib/game/world-rules";
import { TEAMS, type TeamId } from "@/lib/game/vm-rules";
import { Globe } from "./globe/engine";

/** País tal y como lo pinta el mapa. */
export type GlobeCountry = { id: string; owner: TeamId | null; capital: boolean; defense: number; max: number; progress: number; shield?: boolean };

const WORLD = WORLD_DATA as Country[];
const ZOOMS: [string, string, number][] = [
  ["+", "Acercar", 1.5],
  ["−", "Alejar", 1 / 1.5],
];

/**
 * El globo de «La vuelta al mundo». Aquí solo está la caja; lo mueve y lo pinta la tarjeta gráfica (carpeta
 * globe), sin pasar por React, para que vaya fluido también en móviles sencillos.
 */
export default function VmGlobe({
  countries,
  myTeam,
  selected,
  onSelect,
  focus,
  lift = false,
}: {
  countries: GlobeCountry[];
  myTeam: TeamId | null;
  selected: string | null;
  onSelect: (id: string) => void;
  focus?: string | null;
  /** En el móvil, con la ficha abierta abajo: el país elegido sube para que no quede tapado */
  lift?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const globe = useRef<Globe | null>(null);
  const pick = useRef(onSelect);
  useEffect(() => {
    pick.current = onSelect;
  });

  useEffect(() => {
    // Los lienzos se crean aquí (y no en el JSX) para que cada globo estrene los suyos
    const [map, top] = [0, 1].map(() => {
      const c = document.createElement("canvas");
      c.className = "pointer-events-none absolute inset-0 h-full w-full";
      box.current!.append(c);
      return c;
    });
    const home = WORLD.find((c) => c.id === (myTeam ? TEAMS[myTeam].capital : "ES"))?.ll ?? [10, 40];
    const g = new Globe(box.current!, map, top, WORLD, home, (id) => {
      sounds.pop();
      haptic(8);
      pick.current(id);
      g.focus(id);
    });
    globe.current = g;
    return () => {
      globe.current = null;
      g.destroy();
      map.remove();
      top.remove();
    };
  }, [myTeam]);

  useEffect(() => globe.current?.setCountries(new Map(countries.map((c) => [c.id, c])), myTeam), [countries, myTeam]);
  useEffect(() => globe.current?.select(selected), [selected, myTeam]);
  useEffect(() => globe.current?.raise(lift), [lift, myTeam]);
  // Volar al país que se pide desde fuera (la lista «A punto de caer»)
  useEffect(() => {
    if (focus) globe.current?.focus(focus);
  }, [focus]);

  return (
    <div className="relative h-full">
      <div ref={box} role="img" aria-label="Mapa del mundo con los países de cada equipo" className="relative h-full w-full cursor-grab touch-none select-none [-webkit-touch-callout:none] active:cursor-grabbing" />
      <div className="absolute bottom-4 right-4 flex flex-col gap-2 max-sm:bottom-3 max-sm:right-3">
        {ZOOMS.map(([t, label, f]) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              sounds.pop();
              globe.current?.zoom(f);
            }}
            className="grid h-11 w-11 max-sm:h-[52px] max-sm:w-[52px] place-items-center rounded-full bg-white/15 max-sm:bg-[#24408f]/90 text-[22px] font-light text-white ring-1 ring-white/25 backdrop-blur max-sm:backdrop-blur-none transition hover:scale-110 hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            aria-label={label}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
