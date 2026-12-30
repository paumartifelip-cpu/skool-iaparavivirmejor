"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { sounds } from "@/lib/core/fx";
import { DEAL_FROM, DEAL_LAST, DEAL_TO, usd } from "@/lib/ruleta/prizes";

const DEMO = "TU-CÓDIGO";
/** Texto, captura de la escuela (public/arbol) y dónde hay que tocar, en % de la captura: izquierda, arriba, ancho, alto. Sin captura: dibujado. */
const STEPS: { title: string; text: string; img?: string; at?: number[] }[] = [
  { title: "Entra en la escuela", text: "Toca el botón naranja de abajo y elige «Quiero hacerme alumno».", img: "paso1", at: [5.1, 71.4, 89.7, 13.1] },
  { title: "Elige el de pagar al mes", text: "Es el primero. Pagas un mes y te das de baja cuando quieras.", img: "paso2", at: [5.1, 22.7, 89.7, 6.8] },
  { title: "Pon tu código", text: "Toca «¿Tienes un cupón?», pégalo y toca «Aplicar». El precio baja al momento." },
  { title: "Pon tus datos y toca «Pagar»", text: "Todavía no se cobra nada: se abre la página de pago, con tu descuento ya puesto.", img: "paso3", at: [5.1, 68.8, 89.7, 7.4] },
  { title: "Paga y ya estás dentro", text: `Pagas ${usd(DEAL_TO)} al mes, de por vida. Entras al momento.` },
];
const SECONDS = 6;

const everySecond = (tick: () => void) => {
  const t = setInterval(tick, 1000);
  return () => clearInterval(t);
};

/** Cuánto queda para usar el código. En el servidor sale «--»: su hora no es la del móvil. */
function Clock({ until }: { until: number }) {
  const now = useSyncExternalStore(everySecond, () => Math.floor(Date.now() / 1000), () => 0);
  const s = Math.max(0, Math.floor(until / 1000) - now);
  const parts: [number, string][] = [[Math.floor(s / 86400), "días"], [Math.floor(s / 3600) % 24, "horas"], [Math.floor(s / 60) % 60, "min"], [s % 60, "seg"]];
  return (
    <div role="timer" aria-label={now ? `Te quedan ${parts[0][0]} días y ${parts[1][0]} horas` : `Hasta el ${DEAL_LAST}`} className="pa-clock">
      {parts.map(([n, name]) => (
        <span key={name} aria-hidden>
          <b>{now ? String(n).padStart(2, "0") : "--"}</b>
          {name}
        </span>
      ))}
    </div>
  );
}

/** El descuento, paso a paso (Pau, 25-12-2026): reloj hasta el 5 de enero, el código para copiar y los pasos con capturas, que pasan solos hasta que se toca algo. */
export default function Pasos({ code, until, test, school }: { code: string; until: string; test: boolean; school: string }) {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);
  const [copied, setCopied] = useState(false);
  // Si ya ha terminado lo dice el servidor (sin fecha), no el reloj del móvil, que puede ir adelantado
  const over = !until;
  // Las capturas, bajadas de antes: si no, cada paso sale un momento en blanco
  useEffect(() => {
    for (const x of STEPS) if (x.img) new Image().src = `/arbol/${x.img}.webp`;
  }, []);
  useEffect(() => {
    if (!auto || over || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % STEPS.length), SECONDS * 1000);
    return () => clearTimeout(t);
  }, [auto, over, step]);

  if (over) return <p className="mt-6 rounded-2xl bg-[#eef2fb] px-4 py-3 text-center text-[17px] font-semibold">Este descuento valía hasta el {DEAL_LAST} y ya ha terminado.</p>;
  if (!code && !test) return <p className="mt-6 rounded-2xl bg-[#eef2fb] px-4 py-3 text-center text-[17px] font-semibold">Tu código está en el móvil u ordenador donde abriste el regalo.</p>;

  const shown = code || DEMO;
  const s = STEPS[step];
  const go = (to: number) => {
    sounds.select();
    setAuto(false);
    setStep((to + STEPS.length) % STEPS.length);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shown);
      setCopied(true);
      sounds.done();
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Sin permiso para copiar: el código se puede seleccionar a mano
    }
  };
  return (
    <div className="pa">
      <p className="text-center text-[19px] font-extrabold">Tu regalo de Reyes</p>
      <p className="mt-2 text-balance text-center text-[18px] leading-snug">Entrar en la escuela de Pau cuesta {usd(DEAL_FROM)} al mes. <b>Es tu oportunidad:</b> este vale es solo para ti y con él pagas <b className="whitespace-nowrap">{usd(DEAL_TO)} al mes</b>, de por vida. Tienes todos los cursos.</p>
      {/* Pau, 30-12-2026: que se vea mucho que no hay permanencia */}
      <div className="mt-5 rounded-[22px] border-[3px] border-[#0b5c4b] bg-[#e9f3ee] px-4 py-4 text-center">
        <p className="text-balance text-[24px] font-extrabold leading-tight tracking-[-0.02em]">Pagas un mes y te das de baja cuando quieras</p>
        <p className="mt-2 text-balance text-[18px] leading-snug">Sin permanencia. Si solo quieres estar un mes, pagas <b className="whitespace-nowrap">{usd(DEAL_TO)}</b>, te das de baja y no se te cobra nada más.</p>
        <p className="mt-2 text-balance text-[17px] leading-snug">Lo haces tú, desde la escuela: toca tu foto, «Mi suscripción» y «Gestionar mi suscripción».</p>
      </div>
      <p className="mx-auto mt-5 w-fit rounded-[22px] bg-[#b3341c] px-6 py-2.5 text-center text-[22px] font-extrabold leading-tight text-[#fffdf6]">Canjeable hasta <span className="whitespace-nowrap">el {DEAL_LAST}</span></p>
      <p className="mt-2 text-center text-[17px]">Te queda este tiempo para usarlo:</p>
      <Clock until={Date.parse(until)} />

      <p className="mt-5 text-center text-[17px] font-bold">Tu código de descuento: cópialo, te hará falta en el paso 3</p>
      <div className="pa-code">
        <b className="select-all">{shown}</b>
        <button type="button" onClick={copy} className="tr-press">{copied ? "Copiado ✓" : "Copiar"}</button>
      </div>
      {test && <p className="mt-2 text-center text-[16px] text-[#4a5163]">En la prueba no se enseña el código de verdad.</p>}

      <h2 className="mt-6 text-center text-[24px] font-extrabold leading-tight tracking-[-0.02em]">Después, activa tu precio</h2>
      <section aria-label={`Paso ${step + 1} de ${STEPS.length}`} className="pa-step" onPointerDown={() => setAuto(false)}>
        <div key={step} className="pa-in">
          <p className="pa-title"><i>{step + 1}</i><b>{s.title}</b></p>
          <p className="pa-text">{s.text}</p>
          <div aria-hidden className="pa-phone">
            {s.img && s.at ? (
              // En el móvil solo se ve el trozo donde hay que tocar (--y: cuánto sube la captura)
              <div className="pa-view" style={{ "--y": `${-Math.min(43, Math.max(0, s.at[1] + s.at[3] / 2 - 28))}%` } as React.CSSProperties}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/arbol/${s.img}.webp`} alt="" width={585} height={1200} />
                <span className="pa-tap" style={{ left: `${s.at[0]}%`, top: `${s.at[1]}%`, width: `${s.at[2]}%`, height: `${s.at[3]}%` }} />
              </div>
            ) : step === 2 ? (
              <div className="pa-stripe">
                <small>¿Tienes un cupón?</small>
                <p className="pa-price"><s>{usd(DEAL_FROM)}</s><b>{usd(DEAL_TO)}</b><span>al mes</span></p>
                <div className="pa-field"><span>{shown}</span></div>
                <p className="pa-ok">✓ Descuento aplicado</p>
                <hr />
                <p className="pa-row"><span>Total</span><b>{usd(DEAL_TO)}</b></p>
              </div>
            ) : (
              <div className="pa-stripe pa-done">
                <b>✓</b>
                <strong>¡Ya eres alumno!</strong>
                <span>{usd(DEAL_TO)} al mes, de por vida</span>
              </div>
            )}
          </div>
        </div>
      </section>
      <div className="pa-nav">
        <button type="button" onClick={() => go(step - 1)} aria-label="Paso anterior" className="tr-press">‹</button>
        <span aria-hidden>{STEPS.map((x, i) => <i key={x.title} data-on={i === step} />)}</span>
        <button type="button" onClick={() => go(step + 1)} aria-label="Paso siguiente" className="tr-press">›</button>
      </div>
      <a href={`${school}/unete?regalo=1`} target="_blank" rel="noopener noreferrer" className="pa-go tr-press">Activar mi regalo</a>
      <p className="mt-2 text-balance text-center text-[17px] font-bold">Sin permanencia: te das de baja cuando quieras.</p>
    </div>
  );
}
