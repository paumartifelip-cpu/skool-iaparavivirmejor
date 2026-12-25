"use client";

import { useEffect, useRef, useState } from "react";
import { haptic, sounds } from "@/lib/core/fx";
import { confetti } from "./confetti";
import { fuegos } from "./fuegos";

const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
/** Las doce campanadas: cuándo suena la primera y cada cuánto, en segundos. */
const FIRST = 2.2;
const EVERY = 0.56;
const MIDNIGHT = FIRST + EVERY * 12 + 0.3;

/**
 * El final de todo (Pau, 25-12-2026: «una animación más larga y más espectacular»): después del regalo del 31, unos 29 segundos.
 * El reloj llega a las doce, suenan las campanadas, 2026 pasa a 2027 y todo son fuegos artificiales con «¡Feliz Año Nuevo!» y el nombre. Se puede saltar.
 * gifts: cuántos regalos ha abierto.
 */
export default function Fiesta({ first, gifts, onEnd }: { first: string; gifts: number; onEnd: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const show = useRef<ReturnType<typeof fuegos> | null>(null);
  const end = useRef(onEnd);
  const [act, setAct] = useState<"clock" | "year" | "happy" | "bye">("clock");
  const [strike, setStrike] = useState(0);
  const [turned, setTurned] = useState(false);
  const [line, setLine] = useState("Se acaba el año…");
  useEffect(() => {
    end.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    if (!cv.current) return;
    const f = fuegos(cv.current);
    show.current = f;
    /** Un cohete: sube, y al estallar suena. */
    const rocket = (s: number, x: number, y: number, size = 0.8): [number, () => void][] => [
      [s, () => f.launch(x, y, undefined, size)],
      [s + 0.85, () => (sounds.firework(), haptic(15))],
    ];
    const M = MIDNIGHT;
    const plan: [number, () => void][] = [
      [0.4, () => sounds.riser(1.6)],
      [FIRST - 0.1, () => setLine("¡Las doce campanadas!")],
      ...Array.from({ length: 12 }, (_, i): [number, () => void] => [FIRST + i * EVERY, () => (setStrike(i + 1), sounds.campana(), haptic(20 + i * 3))]),
      [M, () => (setAct("year"), setLine("Adiós, 2026…"), sounds.drumroll(1.5))],
      [M + 1.6, () => {
        setTurned(true);
        setLine("¡Hola, 2027!");
        sounds.impact();
        sounds.fanfare();
        haptic([40, 40, 90]);
        f.burst(0.5, 0.42, 0, 1.25);
        confetti("corners", 160);
      }],
      ...rocket(M + 2, 0.2, 0.2),
      ...rocket(M + 2.4, 0.8, 0.16),
      ...rocket(M + 3.1, 0.5, 0.12, 1),
      [M + 4.4, () => {
        setAct("happy");
        setLine("");
        sounds.legendary();
        sounds.cheer(4.5);
        haptic([40, 40, 40, 40, 140]);
        f.burst(0.25, 0.25, 3, 1);
        f.burst(0.75, 0.25, 4, 1);
        confetti("corners", 220);
      }],
      ...[[5, 0.15, 0.3], [5.6, 0.85, 0.22], [6.3, 0.4, 0.12], [7, 0.7, 0.14], [7.7, 0.2, 0.16], [8.4, 0.9, 0.3], [9.1, 0.5, 0.1]].flatMap(([s, x, y]) => rocket(M + s, x, y, 0.95)),
      [M + 6.6, () => setLine(gifts > 1 ? `Has abierto ${gifts} regalos` : "Has abierto el último regalo")],
      [M + 8.6, () => (confetti("corners", 160), sounds.shimmer())],
      [M + 10.4, () => (setAct("bye"), setLine("¡Nos vemos en 2027!"), sounds.done(), sounds.riser(1.6))],
      // La traca final
      ...Array.from({ length: 14 }, (_, i) => rocket(M + 11.2 + i * 0.28, [0.12, 0.88, 0.3, 0.7, 0.5][i % 5], 0.1 + ((i * 7) % 5) * 0.055, 0.8 + (i % 3) * 0.15)).flat(),
      [M + 15.9, () => {
        for (const x of [0.2, 0.5, 0.8]) f.burst(x, 0.22, 0, 1.1);
        sounds.impact();
        sounds.legendary();
        sounds.cheer(3.5);
        confetti("corners", 240);
        haptic([60, 40, 60, 40, 200]);
      }],
      [M + 19.6, () => end.current()],
    ];
    const ts = plan.map(([s, run]) => setTimeout(run, s * 1000));
    return () => {
      ts.forEach(clearTimeout);
      f.stop();
    };
  }, [gifts]);

  return (
    <div className="ga fi" data-act={act} onPointerDown={(e) => show.current?.burst(e.clientX / innerWidth, e.clientY / innerHeight, undefined, 0.45)}>
      <p className="sr-only" role="status">¡Feliz Año Nuevo{first && `, ${first}`}!</p>
      <canvas ref={cv} aria-hidden className="op-back" />
      <div aria-hidden className="ga-mid">
        {act === "clock" && (
          <div className="fi-clock" data-on={strike > 0} key="clock">
            {Array.from({ length: 12 }, (_, i) => (
              <i key={i} data-lit={strike > i} style={{ left: `${50 + 40 * Math.sin(((i + 1) * Math.PI) / 6)}%`, top: `${50 - 40 * Math.cos(((i + 1) * Math.PI) / 6)}%` }}>{i + 1}</i>
            ))}
            {strike ? <b key={strike}>{strike}</b> : <><span className="fi-hour" /><span className="fi-min" /></>}
          </div>
        )}
        {act === "year" && (
          <div className="fi-year" data-turned={turned}>
            <b>202</b>
            <span><b className="fi-old">6</b>{turned && <b className="fi-new">7</b>}</span>
          </div>
        )}
        {act === "happy" && (
          <div className="fi-happy">
            {["¡Feliz", "Año", "Nuevo!"].map((w, i) => <b key={w} style={nth(i)}>{w}</b>)}
            {first && <span style={{ "--n": Math.max(6, first.length) } as React.CSSProperties}>{first}</span>}
          </div>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {act === "bye" && <img src="/seed/pau-perfil.webp" alt="" className="ga-pau" />}
      </div>
      <div aria-hidden className="ga-foot">
        {line && <p key={line} className="ga-line">{line.split(" ").map((w, i) => <span key={i} style={nth(i)}>{w} </span>)}</p>}
      </div>
      <button type="button" onClick={() => end.current()} className="ga-skip tr-press">Saltar</button>
    </div>
  );
}
