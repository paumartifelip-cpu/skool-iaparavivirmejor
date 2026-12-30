"use client";

import { useEffect, useRef, useState } from "react";
import { haptic, sounds } from "@/lib/core/fx";
import { BETA, CALL, DEAL_LAST, dealTo, isDeal, OWN, pricesOf, usd } from "@/lib/ruleta/prizes";
import { DROPS, SPINS } from "./bombo";
import { confetti } from "./confetti";
import { LOCKS, OPENS, vault } from "./vault";
import Ticket from "./Ticket";

const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
export const Line = ({ text }: { text: string }) => (
  <p key={text} className="ga-line">
    {text.split(" ").map((w, i) => (
      <span key={i} style={nth(i)}>{w} </span>
    ))}
  </p>
);

/**
 * La gala de los premios gordos (Pau, 25-12-2026): unos 27 segundos que, con lo que tarda en abrirse la caja, son medio minuto.
 * Se apaga todo y late una luz; encajan los tres anillos de una caja fuerte; sale el nombre de la persona; y el premio se
 * descubre poco a poco: los siete días de uno en uno, un teléfono que suena y es Pau, o la nueva escuela que se enciende. Se puede saltar con un botón.
 * El descuento es el Gordo (Pau: «como si hubiese tocado el Gordo de verdad»): en vez de caja fuerte, un bombo; la bola lleva el nombre, se canta el Gordo con lluvia de
 * monedas y el precio baja a trozos, de 59 a 24,99 (PRICES). Dura unos 18 segundos más. Siempre dice que es el Gordo «de la escuela»: que nadie crea que ha ganado dinero.
 */
export default function Gala({ kind, first, onEnd }: { kind: number; first: string; onEnd: () => void }) {
  const deal = isDeal(kind);
  const prices = pricesOf(kind);
  const cv = useRef<HTMLCanvasElement>(null);
  const show = useRef<ReturnType<typeof vault> | null>(null);
  /** El precio que se ve: cuál de «prices» y el número, que baja de uno en uno. */
  const [cut, setCut] = useState(0);
  const [now, setNow] = useState(prices[0]);
  const end = useRef(onEnd);
  const [line, setLine] = useState("");
  const [act, setAct] = useState<"vault" | "name" | "you" | "ring" | "pau" | "count" | "gordo" | "school" | "ticket">("vault");
  const [day, setDay] = useState(0);
  const [skip, setSkip] = useState(false);

  useEffect(() => {
    if (!cv.current) return;
    const v = vault(cv.current, deal);
    show.current = v;
    let roll = 0;
    const slam = (...colors: string[]) => {
      v.flood(...colors);
      v.burst(54, 1.15);
      sounds.impact();
      haptic([40, 40, 90]);
    };
    /** Baja al siguiente precio de uno en uno, en medio segundo. */
    const fall = (to: number) => {
      const from = prices[to - 1];
      const t0 = performance.now();
      setCut(to);
      sounds.thud();
      haptic(20 + to * 15);
      let seen = from;
      const step = () => {
        const n = Math.max(prices[to], Math.round(from - ((performance.now() - t0) / 500) * (from - prices[to])));
        if (n !== seen) {
          seen = n;
          setNow(n);
          sounds.tick();
        }
        if (n > prices[to]) roll = requestAnimationFrame(step);
      };
      step();
    };
    /** La llamada y el Gordo tienen más escenas: su vale sale después. */
    const later = deal ? 18 : kind === CALL ? 1 : 0;
    const plan: [number, () => void][] = [
      ...[0.5, 1.6, 2.7, 3.7].map((s): [number, () => void] => [s, () => (sounds.heartbeat(), haptic(20))]),
      [0.6, () => setLine("Espera…")],
      [2.4, () => setLine("Esto no es un regalo normal.")],
      [3.5, () => setSkip(true)],
      ...(deal
        ? ([
            [SPINS, () => (setLine("¡Es el bombo!"), sounds.impact(), haptic(30))],
            [SPINS + 0.4, () => sounds.rattle(DROPS - SPINS - 0.5)],
            [6.5, () => setLine("Gira, gira, gira…")],
            [DROPS, () => (setLine("¡Ha salido una bola!"), v.burst(24, 0.6), sounds.thud(), sounds.bells(2), haptic([30, 40, 50]))],
            [9.2, () => sounds.riser(1)],
          ] as [number, () => void][])
        : ([[4.8, () => (setLine("Se está abriendo algo muy especial…"), sounds.riser(1.2))]] as [number, () => void][])),
      ...(deal ? [] : LOCKS).map((s, i): [number, () => void] => [s, () => (sounds.impact(), sounds.bells(1 + i * 0.5), haptic(25 + i * 15), v.burst(12 + i * 8, 0.6))]),
      ...(deal ? [] : ([[7.3, () => setLine(kind === BETA ? "Solo para quien ha ido viniendo." : "Casi nadie lo va a encontrar.")],
      [9.1, () => (setLine(""), sounds.riser(1.1))]] as [number, () => void][])),
      [OPENS, () => slam("#fffdf6", "#f7d150", "#cf5a2a", "#2853b0")],
      [OPENS + 0.35, () => (setAct("name"), setLine(deal ? "¡Lleva tu nombre!" : ""), sounds.fanfare())],
      [12.2, () => (setAct("you"), sounds.shimmer(), v.burst(30), haptic(30))],
      ...(deal
        ? ([
            [13.6, () => (setLine("Y es…"), v.flood("#060b1f"), sounds.drumroll(1.5), haptic([20, 60, 20, 60, 20]))],
            [15.2, () => {
              setAct("gordo");
              setLine("");
              slam("#fffdf6", "#f7d150", "#cf5a2a");
              v.rain(5);
              sounds.gordo();
              sounds.cheer(4);
              confetti("corners", 200);
            }],
            [16.6, () => (v.burst(50), sounds.legendary(), sounds.coins(), haptic([40, 40, 40, 40, 120]))],
            [17.2, () => setLine("¡Como si te tocara la lotería!")],
            [18.2, () => (confetti("corners", 160), sounds.coins(), v.burst(40))],
            [19.6, () => setLine("¿Y qué has ganado?")],
            // El precio baja a trozos, con parada en cada uno (Pau, 27-12-2026): que 50 parezca un descuento flojo, y que siga bajando
            [21, () => (setAct("count"), setLine(kind === OWN ? "La escuela cuesta esto" : "Entrar en la escuela cuesta esto"), v.flood("#14204a"), sounds.thud(), haptic(25))],
            [24, () => (fall(1), setLine(`Con tu vale, baja a ${usd(prices[1])}`))],
            [25.6, () => setLine("¿Ya está? ¿Solo eso?")],
            [27.4, () => (fall(2), setLine("¡Espera, que sigue bajando!"), v.flood("#1b3a86"), v.burst(24, 0.7))],
            [30, () => (fall(3), setLine("¡Y baja más!"), v.flood("#2853b0"), v.burst(40, 0.9), sounds.bells(2))],
            [31.6, () => (setLine("¿Se queda aquí?"), sounds.drumroll(1.7), haptic([20, 60, 20, 60, 20]))],
            [33.4, () => (fall(4), setLine(`¡${usd(dealTo(kind))} al mes, de por vida!`), slam("#fffdf6", "#cf5a2a", "#2853b0"), v.rain(3), sounds.gordo(), sounds.cheer(3), confetti("corners", 200))],
            [34.6, () => (sounds.legendary(), sounds.coins(), v.burst(50), confetti("corners", 140))],
            [35.4, () => setLine("Pagas un mes y te das de baja cuando quieras")],
          ] as [number, () => void][])
        : kind === CALL
        ? ([
            [14.4, () => (setAct("ring"), setLine("Está sonando un teléfono…"), v.flood("#14204a"))],
            ...[14.6, 15.8, 17].map((s): [number, () => void] => [s, () => (sounds.ring(), haptic([60, 40, 60, 40, 60]), v.burst(8, 0.5))]),
            [16, () => setLine("¿Quién será?")],
            [17.8, () => (setAct("pau"), setLine("¡Es Pau!"), slam("#fffdf6", "#5db8ea", "#2853b0"), sounds.fanfare())],
            [19.2, () => (setAct("count"), setLine("Para hablar de lo tuyo, a solas"), v.flood("#cf5a2a", "#1b3a86"), v.burst(40), sounds.impact(), haptic(50), confetti("corners", 120))],
            [21, () => sounds.shimmer()],
          ] as [number, () => void][])
        : kind === BETA
        ? ([
            [14.4, () => (setAct("school"), setLine("Has vuelto día tras día…"), v.flood("#14204a"), sounds.thud(), haptic(25))],
            [16.2, () => (setLine("Y ahora se abre otra puerta."), v.burst(24, 0.7), sounds.drumroll(1.6))],
            [17.8, () => (setAct("count"), setLine("Pruébala y cuéntale a Pau qué te parece"), slam("#fffdf6", "#5db8ea", "#2853b0"), sounds.fanfare(), confetti("corners", 120))],
            [19.4, () => (v.burst(40), sounds.shimmer())],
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
      [later + 20.6, () => (setAct("ticket"), setLine(deal ? "Y aquí tienes tu vale…" : "Y aquí lo tienes…"), v.flood("#17307a"), sounds.spin(3, 1.4))],
      // El sello del vale cae 3,08 s después de salir (tk-free, en arbol.css)
      [later + 23.7, () => (slam("#fffdf6", "#f7d150", "#cf5a2a", "#2853b0"), sounds.legendary(), confetti("corners", 220), setLine(""))],
      [later + 24, () => setLine(deal ? `Canjeable hasta el ${DEAL_LAST}` : kind === BETA ? "Te lo has ganado." : "Hay poquísimos. Y este es tuyo.")],
      [later + 25, () => (confetti("corners", 140), sounds.shimmer())],
      [later + 26.4, () => end.current()],
    ];
    const ts = plan.map(([s, run]) => setTimeout(run, s * 1000));
    return () => {
      ts.forEach(clearTimeout);
      cancelAnimationFrame(roll);
      v.stop();
    };
  }, [deal, kind, prices]);

  return (
    <div className="ga" data-act={act} onPointerDown={(e) => show.current?.burst(10, 0.4, { x: e.clientX, y: e.clientY })}>
      <p className="sr-only" role="status">Has encontrado un premio muy especial. Se está abriendo.</p>
      <canvas ref={cv} aria-hidden className="op-back" />
      <div aria-hidden className="ga-mid">
        {(act === "name" || act === "you") && (
          <div className={`ga-name ${deal ? "ga-ball" : ""}`} style={{ "--n": Math.max(4, first.length) } as React.CSSProperties}>
            <b>{first}</b>
            {act === "you" && <span>¡te ha tocado a ti!</span>}
          </div>
        )}
        {act === "gordo" && (
          <div className="ga-gordo">
            <b>¡EL</b>
            <b>{"GORDO!".split("").map((l, i) => <i key={i} style={nth(i)}>{l}</i>)}</b>
            <span>de la escuela de Pau</span>
          </div>
        )}
        {act === "ring" && (
          <div className="ga-ring">
            <i /><i /><i />
            <svg viewBox="0 0 24 24"><path d="M6.6 10.8c1.5 2.9 3.7 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.2.4 2.4.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.500c.6 0 1 .4 1 1 0 1.200.2 2.400.6 3.600.1.300 0 .700-.200 1z" /></svg>
          </div>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {act === "pau" && <img src="/seed/pau-perfil.webp" alt="" className="ga-pau" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {act === "school" && <img src="/app/logo-192.png" alt="" className="ga-pau" />}
        {act === "count" &&
          (kind === BETA ? (
            <div className="ga-count ga-beta">
              <b>BETA</b>
              <span>tester de la<br />nueva escuela</span>
            </div>
          ) : kind === CALL ? (
            <div className="ga-count">
              <b>10</b>
              <span>minutos con Pau</span>
            </div>
          ) : deal ? (
            <div className="ga-count ga-price">
              <p className="ga-was">{cut ? prices.slice(0, cut).map((p) => <s key={p}>{usd(p)}</s>) : <span>La escuela de Pau</span>}</p>
              <b key={cut} data-end={cut === prices.length - 1}><small>$</small>{Math.floor(now)}{now % 1 > 0 && <small>{usd(now).slice(-3)}</small>}</b>
              <span>{cut === prices.length - 1 ? "al mes, de por vida" : "al mes"}</span>
            </div>
          ) : (
            day > 0 && (
              <div key={day} className="ga-count ga-day">
                <b>{day}</b>
                <span>{day === 1 ? "día" : "días"}</span>
              </div>
            )
          ))}
        {act === "ticket" && <Ticket kind={kind} />}
      </div>
      <div aria-hidden className="ga-foot">{line && <Line key={line} text={line} />}</div>
      {skip && <button type="button" onClick={() => end.current()} className="ga-skip tr-press">Saltar</button>}
    </div>
  );
}
