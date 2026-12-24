"use client";

import { useEffect, useRef, useState } from "react";
import { haptic, sounds } from "@/lib/core/fx";
import { BONUS, type Prize } from "@/lib/ruleta/prizes";
import { confetti } from "./confetti";
import { gather, sparks, trail } from "./magic";
import { Box } from "./Tree";

/**
 * Se abre un regalo a pantalla completa: vuela desde el árbol dejando estela, salta cada vez más fuerte con luz por la rendija
 * (mientras, el servidor decide), se para un instante y estalla. Sale el libro, pasa las páginas y la cámara entra en la buena;
 * o sale la moneda de 20 $. Un toque se salta lo que queda. Desde el segundo regalo, los saltos duran menos.
 */
export default function Opening({ gift, from, prize, quick, onDone }: { gift: number; from: DOMRect; prize: Prize | null; quick: boolean; onDone: () => void }) {
  const [stage, setStage] = useState<"fly" | "shake" | "open" | "out">("fly");
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  const beat = quick ? 1300 : 1900;

  // Vuela desde su sitio debajo del árbol hasta el centro
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (r.left + r.width / 2);
    const dy = from.top + from.height / 2 - (r.top + r.height / 2);
    const a = el.animate(
      [
        { transform: `translate(${dx}px,${dy}px) scale(${from.width / r.width})`, easing: "cubic-bezier(.3,0,.2,1)" },
        { transform: `translate(${dx * 0.35}px,${dy * 0.2 - 90}px) scale(.9) rotate(${dx > 0 ? 14 : -14}deg)`, offset: 0.55, easing: "cubic-bezier(.5,0,.7,.4)" },
        { transform: "translate(0,16px) scale(1.12,.86)", offset: 0.82, easing: "ease-out" },
        { transform: "translate(0,-8px) scale(.98,1.03)", offset: 0.92 },
        { transform: "none" },
      ],
      { duration: 860, fill: "both" },
    );
    trail(el, 0.7);
    const land = setTimeout(() => {
      const b = el.getBoundingClientRect();
      sounds.thud();
      haptic(14);
      sparks({ x: b.left + b.width / 2, y: b.bottom - 6 }, 26, { speed: 330, flat: 0.2, up: 60, g: 80, life: 0.8, size: 13, tint: 1 });
    }, 700);
    const t = setTimeout(() => setStage("shake"), 880);
    return () => {
      a.cancel();
      clearTimeout(land);
      clearTimeout(t);
    };
  }, [from]);

  // Salta al menos «beat», y lo que haga falta hasta saber qué hay dentro
  const [ripe, setRipe] = useState(false);
  useEffect(() => {
    if (stage !== "shake") return;
    const r = box.current?.getBoundingClientRect();
    if (r) gather({ x: r.left + r.width / 2, y: r.top + r.height * 0.5 }, (beat / 1000) * 0.72);
    sounds.riser(beat / 1000);
    // Los tres golpes de op-jump (arbol.css)
    const hits = [0.24, 0.58, 0.78].map((p, i) =>
      setTimeout(() => {
        sounds.bells(1 + i * 0.6);
        haptic(12 + i * 10);
      }, beat * p),
    );
    const t = setTimeout(() => setRipe(true), beat);
    return () => [...hits, t].forEach(clearTimeout);
  }, [stage, beat]);

  const bonus = prize?.bonus;
  const go = ripe && prize !== null;
  useEffect(() => {
    if (!go) return;
    const r = box.current?.getBoundingClientRect();
    const at = { x: innerWidth / 2, y: r ? r.top + r.height * 0.45 : innerHeight / 2 };
    const ts = [
      setTimeout(() => {
        setStage("open");
        haptic([30, 40, 80]);
        sounds.impact();
        if (bonus) sounds.legendary();
        else sounds.fanfare();
        sparks(at, 150, { speed: 620, up: 420, g: 620, life: 1.6, size: 17 });
        confetti(at, bonus ? 170 : 90);
      }, 0),
      ...[160, 320, 480].map((ms) => setTimeout(() => sparks(at, 34, { speed: 170, up: 760, g: 900, life: 1.4, size: 13 }), ms)),
      setTimeout(
        () => {
          setStage("out");
          done.current();
        },
        bonus ? 3300 : 3650,
      ),
    ];
    return () => ts.forEach(clearTimeout);
  }, [go, bonus]);

  return (
    <div aria-hidden className="op" data-stage={stage} style={{ "--d": `${beat}ms` } as React.CSSProperties} onClick={() => stage === "open" && (setStage("out"), onDone())}>
      <div className="op-dark" />
      <div className="op-rays" />
      <div className="op-beams" />
      <div className="op-flash" />
      <div className="op-ring" />
      <div className="op-center">
        <div className="op-ground" />
        {stage === "open" || stage === "out" ? (
          <div className="op-prize">
            {bonus ? (
              <div className="op-coin">{BONUS}</div>
            ) : (
              <div className="op-book">
                <div className="op-page"><b>{prize?.story?.title}</b></div>
                <div className="op-page op-turn" style={{ "--n": 2 } as React.CSSProperties} />
                <div className="op-page op-turn" style={{ "--n": 1 } as React.CSSProperties} />
                <div className="op-page op-turn" />
                <div className="op-cover">
                  <span>Colorín<br />Colorado</span>
                </div>
              </div>
            )}
          </div>
        ) : null}
        <div ref={box} className="op-gift">
          <div className="op-wobble">
            <Box n={gift} />
          </div>
        </div>
      </div>
    </div>
  );
}
