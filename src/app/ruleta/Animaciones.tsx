"use client";

import { useState } from "react";
import { sounds } from "@/lib/core/fx";
import { BETA, BONUS, CALL, DEAL, DEAL_TO, DEAL_UNTIL, GUIDE, usd, PASS, VIDEOS, type Prize, type Story } from "@/lib/ruleta/prizes";
import Opening from "./Opening";
import Pasos from "./Pasos";
import "./arbol.css";

const sample = (num: number, title: string, more: Partial<Story> = {}): Story => ({ num, title, ref: "", body: "", ...more });
/** [nombre, lo que dura, premio] */
const LIST: [string, string, Omit<Prize, "gift">][] = [
  ["Una llamada de 10 minutos con Pau", "30 segundos", { bonus: false, story: sample(CALL, "", { pass: "" }) }],
  [`La escuela por ${usd(DEAL_TO)} al mes`, "30 segundos", { bonus: false, story: sample(DEAL, "", { pass: "" }) }],
  ["7 días gratis en la escuela", "30 segundos", { bonus: false, story: sample(PASS, "", { pass: "" }) }],
  ["Beta tester de la nueva escuela", "30 segundos", { bonus: false, story: sample(BETA, "", { pass: "" }) }],
  [BONUS, "6 segundos", { bonus: true, story: null }],
  ["Una guía", "6 segundos", { bonus: false, story: sample(GUIDE, "Haz crecer tu canal de YouTube", { guide: "#" }) }],
  ["Un vídeo", "6 segundos", { bonus: false, story: VIDEOS[0] }],
  ["Un cuento", "6 segundos", { bonus: false, story: sample(1, "Los dos panaderos") }],
];

/** Para Pau: todas las animaciones de los regalos, de una en una (ruleta.paumartifelip.com/?animaciones=1). No abre ni guarda nada, y no lleva enlaces. */
export default function Animaciones({ school }: { school: string }) {
  const [play, setPlay] = useState<{ i: number; from: DOMRect } | null>(null);
  const [seen, setSeen] = useState<number[]>([]);
  return (
    <div className="tr-root min-h-svh bg-[#0b1430] px-5 py-8 text-white">
      <main className="mx-auto max-w-[620px]">
        <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[44px]">Todas las animaciones</h1>
        <p className="mt-2 text-[17px] leading-snug text-[#dbe5ff]">Toca una para verla, con sonido. Aquí no se gana ni se guarda nada.</p>
        <ul className="mt-6 grid gap-3">
          {LIST.map(([name, time], i) => (
            <li key={name}>
              <button
                type="button"
                disabled={!!play}
                onClick={(e) => {
                  sounds.select();
                  setPlay({ i, from: e.currentTarget.getBoundingClientRect() });
                }}
                className={`tr-press flex min-h-[76px] w-full items-center gap-4 rounded-[24px] px-5 py-3 text-left text-[#14161f] ${i < 4 ? "bg-[#f7d150]" : "bg-white"}`}
              >
                <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#14161f] text-[18px] text-white">▶</span>
                <span>
                  <b className="block text-[19px] font-extrabold leading-tight">{name}</b>
                  <span className="text-[16px]">{time}{seen.includes(i) && " · Vista ✓"}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <h2 className="mt-10 text-[24px] font-extrabold leading-tight tracking-[-0.02em]">Lo que sale después del descuento</h2>
        <div className="tr-sheet mt-3" suppressHydrationWarning>
          <Pasos code="" until={DEAL_UNTIL} test school={school} />
        </div>
        <a href="?prueba=1" className="mt-6 inline-flex min-h-12 items-center text-[17px] font-bold underline">Ver el árbol en modo prueba</a>
      </main>
      {play && (
        <Opening
          key={play.i}
          gift={play.i}
          from={new DOMRect(play.from.left + play.from.width / 2 - 40, play.from.top, 80, 80)}
          prize={{ gift: play.i, ...LIST[play.i][2] }}
          quick={false}
          first="Pau"
          onDone={() => {
            setSeen((s) => [...s, play.i]);
            setTimeout(() => setPlay(null), 600);
          }}
        />
      )}
    </div>
  );
}
