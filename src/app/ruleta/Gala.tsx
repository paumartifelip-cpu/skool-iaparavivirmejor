"use client";

import { useEffect, useRef, useState } from "react";
import { haptic, sounds } from "@/lib/core/fx";
import { DEAL_FROM, DEAL_TO } from "@/lib/ruleta/prizes";
import { confetti } from "./confetti";
import { LOCKS, OPENS, vault } from "./vault";
import Ticket from "./Ticket";

const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
const Line = ({ text }: { text: string }) => (
  <p key={text} className="ga-line">
    {text.split(" ").map((w, i) => (
      <span key={i} style={nth(i)}>{w} </span>
    ))}
  </p>
);

/**
 * La gala de los premios gordos (Pau, 25-12-2026): unos 27 segundos que, con lo que tarda en abrirse la caja, son medio minuto.
 * Se apaga todo y late una luz; encajan los tres anillos de una caja fuerte; sale el nombre de la persona; y el premio se
 * descubre poco a poco: los siete días de uno en uno, o el precio que baja de 60 a 25. Se puede saltar con un botón.
 */
export default function Gala({ deal, first, onEnd }: { deal: boolean; first: string; onEnd: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const show = useRef<ReturnType<typeof vault> | null>(null);
  const price = useRef<HTMLElement>(null);
  const end = useRef(onEnd);
  const [line, setLine] = useState("");
  const [act, setAct] = useState<"vault" | "name" | "you" | "count" | "ticket">("vault");
  const [day, setDay] = useState(0);
  const [skip, setSkip] = useState(false);

  useEffect(() => {
    if (!cv.current) return;
    const v = vault(cv.current);
    show.current = v;
    let roll = 0;
    const slam = (...colors: string[]) => {
      v.flood(...colors);
      v.burst(54, 1.15);
      sounds.impact();
      haptic([40, 40, 90]);
    };
    const plan: [number, () => void][] = [
      ...[0.5, 1.6, 2.7, 3.7].map((s): [number, () => void] => [s, () => (sounds.heartbeat(), haptic(20))]),
      [0.6, () => setLine("Espera…")],
      [2.4, () => setLine("Esto no es un regalo normal.")],
      [3.5, () => setSkip(true)],
      [4.8, () => (setLine("Se está abriendo algo muy especial…"), sounds.riser(1.2))],
      ...LOCKS.map((s, i): [number, () => void] => [s, () => (sounds.impact(), sounds.bells(1 + i * 0.5), haptic(25 + i * 15), v.burst(12 + i * 8, 0.6))]),
      [7.3, () => setLine("Casi nadie lo va a encontrar.")],
      [9.1, () => (setLine(""), sounds.riser(1.1))],
      [OPENS, () => slam("#fffdf6", "#f7d150", "#cf5a2a", "#2853b0")],
      [OPENS + 0.35, () => (setAct("name"), sounds.fanfare())],
      [12.2, () => (setAct("you"), sounds.shimmer(), v.burst(30), haptic(30))],
      ...(deal
        ? ([
            [14.4, () => (setAct("count"), setLine("Normalmente cuesta esto"), v.flood("#14204a"), sounds.thud(), haptic(25))],
            [16, () => {
              setLine("Pero para ti baja…");
              sounds.drumroll(3.2);
              const t0 = performance.now();
              let seen = DEAL_FROM;
              const step = () => {
                const u = Math.min(1, (performance.now() - t0) / 3300);
                const now = Math.round(DEAL_FROM - (DEAL_FROM - DEAL_TO) * (1 - (1 - u) ** 2.2));
                if (now !== seen && price.current) {
                  seen = now;
                  price.current.textContent = String(now);
                  price.current.animate([{ transform: "translateY(-10%) scale(1.06)" }, { transform: "none" }], 140);
                  sounds.tick();
                }
                if (u < 1) roll = requestAnimationFrame(step);
              };
              step();
            }],
            [19.5, () => (setLine("¡Menos de la mitad!"), slam("#fffdf6", "#cf5a2a", "#2853b0"), sounds.fanfare(), confetti("corners", 120))],
          ] as [number, () => void][])
        : ([
            [14.4, () => (setAct("count"), setLine("La escuela, entera para ti…"))],
            ...[1, 2, 3, 4, 5, 6, 7].map((d): [number, () => void] => [
              14.4 + d * 0.62,
              () => {
                setDay(d);
                v.flood(["#cf5a2a", "#1b3a86", "#2853b0"][d % 3]);
                v.burst(8 + d * 5, 0.5 + d * 0.09);
                sounds.pop();
                if (d === 7) sounds.impact();
                haptic(10 + d * 5);
              },
            ]),
            [18.2, () => setLine("¡Una semana!")],
          ] as [number, () => void][])),
      [20.6, () => (setAct("ticket"), setLine("Y aquí lo tienes…"), v.flood("#17307a"), sounds.spin(3, 1.4))],
      // El sello del vale cae 3,08 s después de salir (tk-free, en arbol.css)
      [23.7, () => (slam("#fffdf6", "#f7d150", "#cf5a2a", "#2853b0"), sounds.legendary(), confetti("corners", 220), setLine(""))],
      [24, () => setLine("Hay poquísimos. Y este es tuyo.")],
      [25, () => (confetti("corners", 140), sounds.shimmer())],
      [26.4, () => end.current()],
    ];
    const ts = plan.map(([s, run]) => setTimeout(run, s * 1000));
    return () => {
      ts.forEach(clearTimeout);
      cancelAnimationFrame(roll);
      v.stop();
    };
  }, [deal]);

  return (
    <div className="ga" data-act={act} onPointerDown={(e) => show.current?.burst(10, 0.4, { x: e.clientX, y: e.clientY })}>
      <p className="sr-only" role="status">Has encontrado un premio muy especial. Se está abriendo.</p>
      <canvas ref={cv} aria-hidden className="op-back" />
      <div aria-hidden className="ga-mid">
        {(act === "name" || act === "you") && (
          <div className="ga-name" style={{ "--n": Math.max(4, first.length) } as React.CSSProperties}>
            <b>{first}</b>
            {act === "you" && <span>¡te ha tocado a ti!</span>}
          </div>
        )}
        {act === "count" &&
          (deal ? (
            <div className="ga-count ga-price">
              <b ref={price}>{DEAL_FROM}</b>
              <span>€ al mes</span>
            </div>
          ) : (
            day > 0 && (
              <div key={day} className="ga-count ga-day">
                <b>{day}</b>
                <span>{day === 1 ? "día" : "días"}</span>
              </div>
            )
          ))}
        {act === "ticket" && <Ticket deal={deal} />}
      </div>
      <div aria-hidden className="ga-foot">{line && <Line key={line} text={line} />}</div>
      {skip && <button type="button" onClick={() => end.current()} className="ga-skip tr-press">Saltar</button>}
    </div>
  );
}
