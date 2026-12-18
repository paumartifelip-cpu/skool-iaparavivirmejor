"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { sounds } from "@/lib/core/fx";
import Bola, { type BolaName } from "@/components/ui/Bola";

/**
 * Recorrido corto la primera vez que se entra en el Juego (Pau, 18-12-2026: «4 pasos con luz»).
 * Sale después de la pantalla de bienvenida («¡Eres del equipo…!») y una sola vez en cada dispositivo.
 * Ilumina lo de verdad, como el recorrido de Inicio: una frase por paso y un botón grande.
 */
const KEY = "iavm:recorrido-juego";
type Step = { sel: string; bola: BolaName; title: string; line: string };
const STEPS: Step[] = [
  { sel: '[data-tour-spot="juego-menu"]', bola: "b-objetivos", title: "Tus apartados", line: "El juego se abre poco a poco: cada día que juegas, una cosa nueva." },
  { sel: '[data-tour-spot="juego-ahora"] || [data-tour-spot="juego-paso"] || [data-tour-spot="juego-ultimo"]', bola: "b-jugar", title: "Lo que toca ahora", line: "Aquí ves qué hacer. Toca un país gris, pulsa Atacar y responde 3 preguntas." },
  { sel: '[data-tour-spot="juego-mapa"]', bola: "b-mapa", title: "El mapa", line: "Cada partida que ganas en un país llena una casilla. Llénalas y es de tu equipo." },
  { sel: '[data-tour-spot="juego-marcador"] || [data-tour-spot="juego-mapa"]', bola: "b-equipo", title: "Los equipos", line: "En el mapa ves cuántos países tiene cada equipo. ¡Ayuda al tuyo a ganar!" },
];

const seen = (selector: string): HTMLElement | undefined => {
  const [one, ...rest] = selector.split(" || ");
  const el = Array.from(document.querySelectorAll<HTMLElement>(one)).find((e) => {
    const b = e.getBoundingClientRect();
    return b.width > 0 && b.height > 0;
  });
  return el ?? (rest.length ? seen(rest.join(" || ")) : undefined);
};

type Box = { x: number; y: number; w: number; h: number };

export default function VmTour() {
  const [at, setAt] = useState(-1);
  const [box, setBox] = useState<Box | null>(null);
  const [vh, setVh] = useState(800);

  // Empieza cuando ya no hay ninguna pantalla de bienvenida delante (y solo la primera vez)
  useEffect(() => {
    try {
      if (localStorage.getItem(KEY)) return;
    } catch {
      return;
    }
    const t = setInterval(() => {
      // Espera a que no haya delante ninguna otra pantalla (bienvenida, «¡Logro desbloqueado!», avisos…)
      if (seen('[data-vm-overlay] || [aria-modal="true"] || [role="dialog"]') || !seen(STEPS[0].sel)) return;
      clearInterval(t);
      setAt(0);
    }, 500);
    return () => clearInterval(t);
  }, []);

  // Sigue a lo iluminado (si la página se mueve, la luz va con ello)
  useLayoutEffect(() => {
    if (at < 0) return;
    let id = 0;
    const tick = () => {
      setVh(window.innerHeight);
      const el = seen(STEPS[at].sel);
      const r = el?.getBoundingClientRect();
      const nb = r ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null;
      setBox((p) => (p && nb && p.x === nb.x && p.y === nb.y && p.w === nb.w && p.h === nb.h ? p : nb));
      id = requestAnimationFrame(tick);
    };
    seen(STEPS[at].sel)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    tick();
    return () => cancelAnimationFrame(id);
  }, [at]);

  if (at < 0) return null;
  const s = STEPS[at];
  const last = at === STEPS.length - 1;
  const end = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    sounds.done();
    setAt(-1);
  };
  const next = () => {
    sounds.tick();
    if (last) end();
    else setAt(at + 1);
  };
  // La tarjeta abajo; si tapa lo iluminado, arriba
  const top = !!box && box.y + box.h > vh * 0.55 && box.y > vh * 0.4;
  const pad = 8;
  // Va directo al <body>: así nada de la página se pinta por encima
  return createPortal(
    <div data-vm-tour className="fixed inset-0 z-[190]" aria-label="Cómo funciona el juego">
      {box ? (
        <div
          className="pointer-events-none absolute rounded-[26px] transition-all duration-300"
          style={{ left: box.x - pad, top: box.y - pad, width: box.w + pad * 2, height: box.h + pad * 2, boxShadow: "0 0 0 9999px rgba(8,10,18,.72), 0 0 0 4px #fff" }}
        />
      ) : (
        <div className="absolute inset-0 bg-[rgba(8,10,18,.72)]" />
      )}
      <div className={`absolute inset-x-3 mx-auto max-w-[520px] rounded-[28px] bg-white p-5 text-[#14161f] shadow-2xl sm:p-6 ${top ? "top-3" : "bottom-3"}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5" aria-label={`Paso ${at + 1} de ${STEPS.length}`}>
            <span className="flex gap-1.5">
              {STEPS.map((_, i) => (
                <span key={i} className={`h-2.5 rounded-full transition-all duration-300 ${i === at ? "w-7 bg-[#14161f]" : i < at ? "w-2.5 bg-[#14161f]" : "w-2.5 bg-[#d5d7de]"}`} />
              ))}
            </span>
            <span className="text-[16px] font-semibold text-[#5b5f6b]">
              {at + 1} de {STEPS.length}
            </span>
          </div>
          {!last && (
            <button onClick={end} className="min-h-11 px-2 text-[17px] font-semibold text-[#5b5f6b] underline-offset-4 hover:underline">
              Saltar
            </button>
          )}
        </div>
        <div className="mt-3 flex items-center gap-4">
          <Bola name={s.bola} size={64} className="shrink-0" />
          <div className="min-w-0">
            <h2 className="text-[24px] font-extrabold leading-tight">{s.title}</h2>
            <p className="mt-1 text-[18px] leading-snug text-[#2a2d38]">{s.line}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          {at > 0 && (
            <button onClick={() => setAt(at - 1)} aria-label="Atrás" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#eef0f4] text-[24px] font-bold">
              ‹
            </button>
          )}
          <button onClick={next} className="h-14 w-full rounded-full bg-[#ff6a1a] text-[19px] font-bold text-white outline-none hover:brightness-105 focus-visible:ring-4 focus-visible:ring-[#14161f]/40 active:brightness-95">
            {last ? "¡A jugar!" : "Siguiente"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
