"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Evento } from "@/lib/eventos/datos";
import Problema from "./Problema";

const never = () => () => {};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** La cuenta atrás (Pau, 31-12-2026), segundo a segundo. Sin días cuando ya no queda ninguno. */
function Cuenta({ ms }: { ms: number }) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400);
  const parts: [number, string][] = [[Math.floor(s / 3600) % 24, "horas"], [Math.floor(s / 60) % 60, "min"], [s % 60, "seg"]];
  if (d) parts.unshift([d, d === 1 ? "día" : "días"]);
  return (
    <div className="ev-count" role="timer" aria-label="Lo que falta para empezar">
      {parts.map(([n, t]) => <span key={t}><b>{String(n).padStart(2, "0")}</b>{t}</span>)}
    </div>
  );
}

export default function Clase({ e, now: first, spain, hours }: { e: Evento; now: number; spain: string; hours: { hour: string; places: string }[] }) {
  const [now, setNow] = useState(first);
  const [added, setAdded] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const tell = useRef<HTMLDialogElement>(null);
  const tz = useSyncExternalStore(never, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => "");
  const apple = useSyncExternalStore(never, () => /iPhone|iPad|Macintosh/.test(navigator.userAgent), () => false);
  const key = `evento-${e.id}-${e.start}`;
  const over = now > e.closes;
  const live = !over && now >= e.opens;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    const saved = (() => { try { return localStorage.getItem(key) === "1"; } catch { return false; } })();
    // La ventana sale sola la primera vez; si ya la apuntó, o la clase ha empezado, no.
    const p = setTimeout(() => {
      if (saved) setAdded(true);
      else if (Date.now() < e.opens && !sheet.current?.open && !tell.current?.open) sheet.current?.showModal();
    }, 700);
    return () => { clearInterval(t); clearTimeout(p); };
  }, [e.opens, key]);

  useEffect(() => { if (live || over) sheet.current?.close(); }, [live, over]);

  const add = () => {
    try { localStorage.setItem(key, "1"); } catch {}
    setAdded(true);
    setTimeout(() => sheet.current?.close(), 600);
  };
  const local = tz && new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" }).format(e.start);
  const short = tz && new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" }).format(e.start);
  const hour = tz && new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit" }).format(e.start);
  const buttons = [
    <a key="a" href="/calendario" onClick={add} className={apple ? "ev-go" : "ev-alt"}>{apple ? "Añadir a mi calendario" : "iPhone, Mac u Outlook"}</a>,
    <a key="g" href="/google" target="_blank" rel="noopener" onClick={add} className={apple ? "ev-alt" : "ev-go"}>{apple ? "Uso Google Calendar" : "Añadir a Google Calendar"}</a>,
  ];
  const share = `https://wa.me/?text=${encodeURIComponent(`Mira esta clase en directo de Pau Martí: ${e.title}. Apúntatela aquí: https://eventos.paumartifelip.com`)}`;

  const opens = tz ? `Se abre el ${short} a las ${hour}` : `Se abre: ${spain}`;

  return (
    <main className="ev-main">
      <header className="ev-head">
        <h1>{e.title}</h1>
        <p className="ev-lead">{e.lead}</p>
        {e.points.length > 0 && !over && <ul className="ev-points">{e.points.map((p) => <li key={p}>{p}</li>)}</ul>}
      </header>

      <section className="ev-card">
        {over ? (
          <>
            <h2>Esta clase ya ha terminado</h2>
            {e.replay ? <a className="ev-go" href={e.replay}>Ver la grabación</a> : <p>Guarda este enlace: aquí saldrá la próxima.</p>}
          </>
        ) : (
          <>
            <p className="ev-when"><span className="ev-date">{tz ? cap(local) : spain}</span>{tz && <span className="ev-mine"><small>Tu hora</small><b>{hour}</b></span>}</p>
            {!live && (
              <ul className="ev-hours" aria-label="La hora en cada país">
                {hours.map((h) => <li key={h.hour} className={h.hour === hour ? "is-mine" : undefined}><b>{h.hour}</b><span>{h.places}</span></li>)}
              </ul>
            )}
            {now < e.start ? <Cuenta ms={e.start - now} /> : <p className="ev-now" role="status">Estamos en directo</p>}
            {!live && <button type="button" className={added ? "ev-alt" : "ev-go"} onClick={() => sheet.current?.showModal()}>{added ? "✓ Volver a añadirla al calendario" : "Apuntarla en mi calendario"}</button>}
            {e.ready ? (
              <a className={live ? "ev-go" : "ev-zoom"} href="/entrar" target="_blank" rel="noopener"><span>Entrar por Zoom{!live && <small>{opens}</small>}</span></a>
            ) : (
              <p className="ev-mute">El botón para entrar por Zoom saldrá aquí.</p>
            )}
          </>
        )}
      </section>

      {!over && (
        <div className="ev-more">
          <button type="button" className="ev-tell" onClick={() => tell.current?.showModal()}>Contarle mi problema a Pau</button>
          <a className="ev-share" href={share} target="_blank" rel="noopener">Invitar a un amigo por WhatsApp</a>
        </div>
      )}

      <dialog ref={sheet} className="ev-sheet" aria-labelledby="ev-t" onClick={(x) => { if (x.target === sheet.current) sheet.current?.close(); }}>
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/iconos/b-calendario@4x.webp" alt="" width={120} height={120} />
          <h2 id="ev-t">¿Te la apunto para que no se te pase?</h2>
          <p>{tz ? `${cap(local)}, ${hour}` : spain}. Tu calendario te avisa antes.</p>
          {apple ? buttons : [...buttons].reverse()}
          <button type="button" className="ev-no" onClick={() => sheet.current?.close()}>Ahora no</button>
        </div>
      </dialog>
      <dialog ref={tell} className="ev-sheet" aria-labelledby="ev-p">
        <div><Problema close={() => tell.current?.close()} /></div>
      </dialog>
    </main>
  );
}
