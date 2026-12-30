"use client";

import { useRef, useState } from "react";
import { sounds } from "@/lib/core/fx";
import { BETA, CALL, DEAL, DEAL_TO, DEAL_UNTIL, usd, GAMES_GIFT, OWN, OWN_TO, PASS, PRO, SKILL, VIDEOS, type Story } from "@/lib/ruleta/prizes";
import Fiesta from "./Fiesta";
import { wipe } from "./motion";
import Opening from "./Opening";
import Premio from "./Premio";
import "./arbol.css";

const big = (num: number, title: string, more: Partial<Story> = {}): Story => ({ num, title, ref: "", body: "", pass: "", ...more });

/**
 * Para Pau (arboldenavidad.paumartifelip.com/?animaciones=1): todos los premios de uno en uno, con su animación y lo que sale después, igual que lo verá la gente.
 * No guarda nada ni lleva códigos. games: abre directamente la hoja de los juegos («?animaciones=juegos»). tale y guide: un cuento y una guía de muestra, de la base de datos.
 */
export default function Animaciones({ school, tale, guide, games }: { school: string; tale: Story | null; guide: Story | null; games?: boolean }) {
  const [play, setPlay] = useState<{ i: number; from: DOMRect } | null>(null);
  const [party, setParty] = useState(false);
  const [after, setAfter] = useState<number | null>(games ? 9 : null);
  const [seen, setSeen] = useState<number[]>([]);
  const title = useRef<HTMLHeadingElement>(null);
  const list: [string, string, Story | null][] = [
    ["Una semana gratis de Claude Pro", "35 segundos · Solo Skool, 3 ganadores", big(PRO, "Una semana gratis de Claude Pro")],
    ["Una llamada de 10 minutos con Pau", "30 segundos", big(CALL, "Una llamada de 10 minutos con Pau")],
    [`La escuela por ${usd(DEAL_TO)} al mes (el Gordo)`, "45 segundos · Solo gente nueva, 10 ganadores", big(DEAL, `La escuela por ${usd(DEAL_TO)} al mes`, { until: DEAL_UNTIL })],
    ["7 días gratis en la escuela", "30 segundos", big(PASS, "7 días gratis en la escuela")],
    ["Beta tester de la nueva escuela", "30 segundos", big(BETA, "Beta tester de la nueva escuela")],
    ["La edición de vídeos de Pau", "5 segundos · Para todos los de Skool", { num: SKILL, title: "Edita vídeos al estilo de Pau", ref: "", body: "", skill: "" }],
    ["Una guía", "Gente nueva: 2 segundos, sencillo", guide],
    ["Un vídeo", "Gente nueva: 2 segundos, sencillo", VIDEOS[0]],
    ["Un cuento", "Gente nueva: 2 segundos, sencillo", tale],
    ["Juega con tu pareja (los juegos)", "Gente nueva: 2 segundos, sencillo", GAMES_GIFT],
    [`La escuela por ${usd(OWN_TO)} al mes`, "45 segundos · Una sola persona, el 31", big(OWN, `La escuela por ${usd(OWN_TO)} al mes`, { until: DEAL_UNTIL })],
  ];
  const show = (i: number | null) => {
    setAfter(i);
    scrollTo(0, 0);
  };
  return (
    <div className="tr-root min-h-svh bg-[#0b1430] px-5 pb-2 text-white">
      {after !== null ? (
        <Premio
          key={after}
          prize={{ gift: after, story: list[after][2] }}
          title={title}
          top={list[after][2]?.game && "Tu regalo de hoy"}
          test
          school={school}
          onBack={() => (sounds.select(), wipe("ola", () => show(null), ["#cf5a2a", "#f7d150", "#2853b0"]))}
          backText="Volver a la lista"
        />
      ) : (
        <main className="mx-auto max-w-[620px] py-8">
          <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[44px]">Todos los premios</h1>
          <p className="mt-2 text-[17px] leading-snug text-[#dbe5ff]">Toca uno: ves su animación, con sonido, y después lo que le sale a la persona. Aquí no se gana ni se guarda nada.</p>
          <ul className="mt-6 grid gap-3">
            {list.map(([name, time, story], i) => story && (
              <li key={name} className={`overflow-hidden rounded-[24px] text-[#14161f] ${i < 5 ? "bg-[#f7d150]" : "bg-white"}`}>
                <button
                  type="button"
                  disabled={!!play}
                  onClick={(e) => {
                    sounds.select();
                    setPlay({ i, from: e.currentTarget.getBoundingClientRect() });
                  }}
                  className="tr-press flex min-h-[76px] w-full items-center gap-4 px-5 py-3 text-left"
                >
                  <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#14161f] text-[18px] text-white">▶</span>
                  <span>
                    <b className="block text-[19px] font-extrabold leading-tight">{name}</b>
                    <span className="text-[16px]">{time}{seen.includes(i) && " · Vista ✓"}</span>
                  </span>
                </button>
                <button type="button" disabled={!!play} aria-label={`${name}: ver solo lo que sale después`} onClick={() => (sounds.select(), show(i))} className="min-h-12 w-full border-t-2 border-[#14161f]/15 px-5 text-left text-[16px] font-bold underline underline-offset-4">
                  Ver solo lo que sale después
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => (sounds.select(), setParty(true))} className="tr-press mt-3 flex min-h-[76px] w-full items-center gap-4 rounded-[24px] bg-[#f7d150] px-5 py-3 text-left text-[#14161f]">
            <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#14161f] text-[18px] text-white">▶</span>
            <span><b className="block text-[19px] font-extrabold leading-tight">El final: ¡Feliz Año Nuevo!</b><span className="text-[16px]">30 segundos · Sale al volver al árbol con el regalo del 31</span></span>
          </button>
          <a href="?prueba=1" className="mt-6 inline-flex min-h-12 items-center text-[17px] font-bold underline">Ver el árbol en modo prueba</a>
        </main>
      )}
      {party && <Fiesta first="Pau" gifts={7} onEnd={() => wipe("gota", () => setParty(false), ["#cf5a2a", "#f7d150", "#2853b0"])} />}
      {play && (
        <Opening
          key={play.i}
          gift={play.i}
          from={new DOMRect(play.from.left + play.from.width / 2 - 40, play.from.top, 80, 80)}
          prize={{ gift: play.i, story: list[play.i][2] }}
          quick={false}
          plain={list[play.i][2]?.pass === undefined && list[play.i][2]?.skill === undefined}
          first="Pau"
          onDone={() => {
            setSeen((s) => [...s, play.i]);
            show(play.i);
            setTimeout(() => setPlay(null), 600);
          }}
        />
      )}
    </div>
  );
}
