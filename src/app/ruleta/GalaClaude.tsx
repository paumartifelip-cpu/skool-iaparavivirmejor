"use client";

import { useEffect, useRef, useState } from "react";
import { haptic, sounds } from "@/lib/core/fx";
import { PRO } from "@/lib/ruleta/prizes";
import { BOOM, claude, COUNT, DAY_GAP, DAYS, groundOf, JOIN, REVEAL, SECS } from "./claude";
import { confetti } from "./confetti";
import { Line } from "./Gala";
import Ticket from "./Ticket";

const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
const TITLE = ["Una semana", "gratis de", "Claude Pro"];

/**
 * La gala de la semana de Claude Pro (Pau, 29-12-2026): primero avisa («agarra el móvil, en 10 segundos te va a tocar algo importante») para que la persona
 * tenga lista la foto; con cada segundo la forma se transforma; estalla en siete días, que se juntan, y sale el premio. Unos 35 segundos; se puede saltar.
 */
export default function GalaClaude({ first, onEnd }: { first: string; onEnd: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const end = useRef(onEnd);
  const [act, setAct] = useState<"wait" | "count" | "days" | "title" | "pau" | "ticket">("wait");
  const [left, setLeft] = useState(SECS);
  const [line, setLine] = useState("");
  const [skip, setSkip] = useState(false);

  useEffect(() => {
    if (!cv.current) return;
    const v = claude(cv.current);
    const plan: [number, () => void][] = [
      ...[0.5, 1, 1.32].map((s, i): [number, () => void] => [s, () => (sounds.thud(), haptic(24 - i * 7))]),
      [0.7, () => setLine(`${first}, espera…`)],
      [1.5, () => sounds.pop()],
      [2.5, () => (sounds.pop(), setLine("Esto no es un regalo normal"))],
      [3, () => setSkip(true)],
      ...Array.from({ length: SECS }, (_, i): [number, () => void] => [
        COUNT + i,
        () => {
          if (!i) setAct("count");
          setLeft(SECS - i);
          v.flood(groundOf(i));
          sounds.tick();
          if (i >= SECS - 3) sounds.bells(1 + (i - SECS + 3) * 0.6);
          else sounds.pop();
          haptic(10 + i * 4);
        },
      ]),
      [COUNT, () => setLine("Te va a tocar algo importante")],
      [COUNT + 3.5, () => setLine("Ten lista la cámara o la captura")],
      [COUNT + 7, () => (setLine("¡Ya casi está!"), sounds.riser(3))],
      [BOOM, () => (setAct("days"), setLine(""), v.flood("#14204a"), v.burst(46, 1.1), sounds.impact(), haptic([40, 40, 90]))],
      ...Array.from({ length: 7 }, (_, i): [number, () => void] => [DAYS + i * DAY_GAP, () => (sounds.pop(), haptic(10 + i * 4), i === 6 && setLine("¡Siete días!"))]),
      [JOIN, () => (sounds.drumroll(0.9), haptic([20, 40, 20, 40]))],
      [
        REVEAL,
        () => {
          setAct("title");
          setLine("");
          v.flood("#f7d150", "#b3341c", "#1b3a86");
          v.burst(60, 1.3);
          sounds.impact();
          sounds.legendary();
          sounds.cheer(3);
          haptic([50, 40, 120]);
          confetti("corners", 200);
        },
      ],
      [REVEAL + 1.8, () => (setLine(`¡Es para ti, ${first}!`), sounds.shimmer())],
      [REVEAL + 4.6, () => (setAct("pau"), setLine("Para estas Navidades"), v.flood("#b3341c"), v.burst(30, 0.9), sounds.fanfare(), haptic(40))],
      [REVEAL + 8, () => (setAct("ticket"), setLine("Prepara la foto…"), v.flood("#2853b0"), sounds.spin(3, 1.4))],
      // El sello del vale cae 3,08 s después de salir (tk-free, en arbol.css)
      [REVEAL + 11.1, () => (v.flood("#fffdf6", "#cf5a2a", "#1b3a86"), v.burst(50), sounds.impact(), sounds.coins(), confetti("corners", 180), setLine("¡Ahora! Haz la foto"), haptic([40, 40, 120]))],
      [REVEAL + 15.5, () => end.current()],
    ];
    const ts = plan.map(([s, run]) => setTimeout(run, s * 1000));
    return () => {
      ts.forEach(clearTimeout);
      v.stop();
    };
  }, [first]);

  return (
    <div className="ga" data-act={act}>
      <p className="sr-only" role="status">Prepara el móvil para hacer una foto: en unos segundos sale un premio importante, una semana gratis de Claude Pro.</p>
      <canvas ref={cv} aria-hidden className="op-back" />
      {act === "count" && (
        <div aria-hidden className="gc-top">
          <b>¡Agarra el móvil!</b>
          <span>Prepárate para hacer una foto</span>
        </div>
      )}
      <div aria-hidden className="gc-mid">
        {act === "count" && <b key={left} className="gc-num">{left}</b>}
        {act === "title" && (
          <div className="gc-title">
            {TITLE.map((t, l) => (
              <b key={t} data-line={l}>
                {t.split("").map((ch, i) => (
                  <i key={i} style={nth(l * 5 + i)}>{ch === " " ? "\u00a0" : ch}</i>
                ))}
              </b>
            ))}
          </div>
        )}
        {act === "pau" && (
          <div className="gc-pau">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/seed/pau-perfil.webp" alt="" className="ga-pau" />
            <span>Un regalo de</span>
            <b>Pau Martí Felip</b>
          </div>
        )}
        {act === "ticket" && <Ticket kind={PRO} />}
      </div>
      <div aria-hidden className="ga-foot">{line && <Line key={line} text={line} />}</div>
      {skip && <button type="button" onClick={() => end.current()} className="ga-skip tr-press">Saltar</button>}
    </div>
  );
}
