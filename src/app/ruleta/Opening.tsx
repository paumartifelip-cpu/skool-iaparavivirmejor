"use client";

import { useEffect, useRef, useState } from "react";
import { haptic, sounds } from "@/lib/core/fx";
import { BONUS, type Prize } from "@/lib/ruleta/prizes";
import { confetti } from "./confetti";
import { Box } from "./Tree";

/**
 * Se abre un regalo a pantalla completa: vuela desde el árbol, tiembla cada vez más mientras el servidor decide,
 * salta la tapa y sale el premio (un libro que se abre o la moneda de 20 $). Un toque se salta lo que queda.
 */
export default function Opening({ gift, from, prize, onDone }: { gift: number; from: DOMRect; prize: Prize | null; onDone: () => void }) {
  const [stage, setStage] = useState<"fly" | "shake" | "open" | "out">("fly");
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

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
        { transform: `translate(${dx * 0.35}px,${dy * 0.2 - 70}px) scale(.86) rotate(${dx > 0 ? 9 : -9}deg)`, offset: 0.55, easing: "cubic-bezier(.4,0,.3,1)" },
        { transform: "translate(0,14px) scale(1.06,.94)", offset: 0.86 },
        { transform: "none" },
      ],
      { duration: 780, fill: "both" },
    );
    const t = setTimeout(() => setStage("shake"), 800);
    return () => {
      a.cancel();
      clearTimeout(t);
    };
  }, [from]);

  // Tiembla al menos 1,5 s, y lo que haga falta hasta saber qué hay dentro
  const [ripe, setRipe] = useState(false);
  useEffect(() => {
    if (stage !== "shake") return;
    sounds.drumroll(1.4);
    const beats = [0, 420, 780, 1080, 1300].map((ms) => setTimeout(() => haptic(12), ms));
    const t = setTimeout(() => setRipe(true), 1500);
    return () => [...beats, t].forEach(clearTimeout);
  }, [stage]);

  const bonus = prize?.bonus;
  const go = ripe && prize !== null;
  useEffect(() => {
    if (!go) return;
    const ts = [
      setTimeout(() => {
        setStage("open");
        haptic([30, 40, 80]);
        if (bonus) sounds.legendary();
        else sounds.fanfare();
        confetti({ x: innerWidth / 2, y: innerHeight * 0.5 }, bonus ? 190 : 130);
      }, 0),
      setTimeout(() => {
        setStage("out");
        done.current();
      }, bonus ? 3100 : 3500),
    ];
    return () => ts.forEach(clearTimeout);
  }, [go, bonus]);

  return (
    <div aria-hidden className="op" data-stage={stage} onClick={() => stage === "open" && (setStage("out"), onDone())}>
      <div className="op-dark" />
      <div className="op-rays" />
      <div className="op-flash" />
      <div className="op-center">
        {stage === "open" || stage === "out" ? (
          <div className="op-prize">
            {bonus ? (
              <div className="op-coin">{BONUS}</div>
            ) : (
              <div className="op-book">
                <div className="op-page"><b>{prize?.story?.title}</b></div>
                <div className="op-page op-page2" />
                <div className="op-cover">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/app/logo-192.png" alt="" className="h-16 w-16 rounded-full bg-white p-1" />
                  <span>
                    Colorín
                    <br />
                    Colorado
                  </span>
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
