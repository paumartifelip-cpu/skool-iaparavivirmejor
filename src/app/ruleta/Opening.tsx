"use client";

import { useEffect, useRef, useState } from "react";
import { haptic, sounds } from "@/lib/core/fx";
import { PRO, type Prize } from "@/lib/ruleta/prizes";
import { confetti } from "./confetti";
import Gala from "./Gala";
import GalaClaude from "./GalaClaude";
import Guide from "./Guide";
import { stage as scene, wipe } from "./motion";
import Ticket from "./Ticket";
import { Box } from "./Tree";

/**
 * Se abre un regalo a pantalla completa: el color de la caja llena la pantalla, el regalo vuela al centro y da tres saltos (3, 2, 1)
 * mientras las formas de detrás se transforman (motion.ts) y el servidor decide. Estalla: sale el libro, pasa las páginas y la
 * cámara entra en la buena; o sale una guía con las hojas en abanico, un vídeo con su botón de play o, con un premio gordo, la gala de medio minuto (Gala.tsx). Un toque se salta lo que queda. Desde el segundo regalo, los saltos duran menos.
 *
 * plain: para quien no está en Skool (Pau, 25-12-2026), los regalos normales se abren sencillos: el regalo se acerca, se levanta la tapa y sale la hoja,
 * sin formas, confeti ni fanfarria. Así, cuando toca un premio gordo, estalla de verdad y hace mucha más ilusión.
 */
export default function Opening({ gift, from, prize, quick, plain = false, first, onDone }: { first: string; plain?: boolean; gift: number; from: DOMRect; prize: Prize | null; quick: boolean; onDone: () => void }) {
  const [stage, setStage] = useState<"fly" | "shake" | "open" | "out">("fly");
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const show = useRef<ReturnType<typeof scene> | null>(null);
  const [gala, setGala] = useState(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  const beat = plain ? 800 : quick ? 1300 : 1900;

  // Lo que pasa detrás del regalo
  useEffect(() => {
    if (plain || !back.current || !box.current) return;
    const s = scene(back.current, gift, { x: from.left + from.width / 2, y: from.top + from.height / 2 }, box.current, beat / 1000);
    show.current = s;
    return s.stop;
  }, [gift, from, beat, plain]);

  // El final: una mancha del color del papel tapa la pantalla y se abre en estrella sobre la hoja del cuento
  const ended = useRef(false);
  const simple = useRef(false);
  const finish = () => {
    if (ended.current) return;
    ended.current = true;
    if (simple.current) {
      setStage("out");
      return done.current();
    }
    sounds.pop();
    wipe("gota", () => {
      setStage("out");
      done.current();
    }, ["#cf5a2a", "#f7d150", "#fffdf6"]);
  };
  const end = useRef(finish);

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
      { duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 860, fill: "both" },
    );
    const land = setTimeout(() => {
      sounds.thud();
      haptic(14);
      show.current?.land();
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
    if (plain) {
      const t = setTimeout(() => setRipe(true), beat);
      return () => clearTimeout(t);
    }
    show.current?.shake();
    sounds.riser(beat / 1000);
    // Los tres golpes de op-jump (arbol.css)
    const hits = [0.24, 0.58, 0.78].map((p, i) =>
      setTimeout(() => {
        show.current?.hit();
        sounds.bells(1 + i * 0.6);
        haptic(12 + i * 10);
      }, beat * p),
    );
    const t = setTimeout(() => setRipe(true), beat);
    return () => [...hits, t].forEach(clearTimeout);
  }, [stage, beat, plain]);

  const video = prize?.story?.video;
  const guide = prize?.story?.guide;
  const skill = prize?.story?.skill !== undefined;
  const game = !!prize?.story?.game;
  const pass = prize?.story?.pass !== undefined;
  const kind = prize?.story?.num ?? 0;
  const go = ripe && prize !== null;
  // Con mala conexión sigue saltando: que se sepa por qué
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 7000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!go) return;
    simple.current = plain && !pass;
    if (simple.current) {
      const ts = [
        setTimeout(() => {
          setStage("open");
          haptic(14);
          sounds.pop();
        }, 0),
        setTimeout(() => end.current(), 750),
      ];
      return () => ts.forEach(clearTimeout);
    }
    const r = box.current?.getBoundingClientRect();
    const at = { x: innerWidth / 2, y: r ? r.top + r.height * 0.45 : innerHeight / 2 };
    const ts = [
      setTimeout(() => {
        setStage("open");
        haptic([30, 40, 80]);
        sounds.impact();
        if (!pass) sounds.fanfare();
        show.current?.burst();
        confetti(at, 90);
      }, 0),
      // Un premio gordo: se apaga todo y empieza la gala. Con «reducir movimiento», el vale quieto y ya
      pass && !matchMedia("(prefers-reduced-motion: reduce)").matches ? setTimeout(() => setGala(true), 450) : setTimeout(() => end.current(), video || guide || skill || game || pass ? 2900 : 3150),
    ];
    return () => ts.forEach(clearTimeout);
  }, [go, video, guide, skill, game, pass, plain]);

  return (
    <div className="op" data-stage={stage} data-soft={plain} data-plain={plain && !(pass && stage === "open")} style={{ "--d": `${beat}ms` } as React.CSSProperties} onClick={() => stage === "open" && !pass && finish()}>
      {gala && (kind === PRO ? <GalaClaude first={first} onEnd={() => end.current()} /> : <Gala kind={kind} first={first} onEnd={() => end.current()} />)}
      <canvas aria-hidden ref={back} className="op-back" />
      {!prize && <p role="status" className={slow ? "op-slow" : "sr-only"}>{slow ? "Tu conexión va lenta. Un momento…" : "Abriendo el regalo…"}</p>}
      <div aria-hidden className="op-center">
        <div className="op-ground" />
        {(stage === "open" || stage === "out") && !(plain && !pass) ? (
          <div className="op-prize">
            {pass ? (
              // Con gala no se enseña aún: se vería el premio antes de tiempo
              matchMedia("(prefers-reduced-motion: reduce)").matches && <Ticket still kind={kind} />
            ) : guide || skill ? (
              <Guide title={prize?.story?.title ?? ""} note={skill ? "Para tu IA" : undefined} />
            ) : game ? (
              <div className="op-tv">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/arbol/juegos.webp" alt="" />
              </div>
            ) : video ? (
              <div className="op-tv">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`https://i.ytimg.com/vi/${video}/hqdefault.jpg`} alt="" />
                <span className="op-play"><i /></span>
              </div>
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
