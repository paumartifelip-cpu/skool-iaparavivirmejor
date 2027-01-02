"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Evento } from "@/lib/eventos/datos";
import Apuntarse from "./Apuntarse";
import Problema from "./Problema";

const never = () => () => {};
const read = (k: string) => { try { return localStorage.getItem(k) ?? ""; } catch { return ""; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };
/** El nombre que dejó al apuntarse a otra clase («apuntado-…», sin contar la marca «-cal»). */
const otra = (mine: string) => { try { return Object.entries({ ...localStorage }).find(([k]) => k.startsWith("apuntado-") && !k.endsWith("-cal") && k !== mine)?.[1] ?? ""; } catch { return ""; } };
let device = "";
/** Un número al azar de este navegador, para no apuntar dos veces a la misma persona. */
const deviceId = () => {
  if (!device) write("evento-yo", (device = read("evento-yo") || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("")));
  return device;
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** La cuenta atrás (Pau, 31-12-2026), segundo a segundo. Sin días cuando ya no queda ninguno. */
function Cuenta({ ms }: { ms: number }) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400);
  const parts: [number, string][] = [[Math.floor(s / 3600) % 24, "horas"], [Math.floor(s / 60) % 60, "min"], [s % 60, "seg"]];
  if (d) parts.unshift([d, d === 1 ? "día" : "días"]);
  return (
    <div className="ev-count">
      <p>Empieza en</p>
      <div role="timer" aria-label="Lo que falta para empezar">
        {/* La clave cambia con el número: así cada cifra nueva entra con su saltito */}
        {parts.map(([n, t]) => <span key={t}><b key={n}>{String(n).padStart(2, "0")}</b>{t}</span>)}
      </div>
    </div>
  );
}

export default function Clase({ e, now: first, spain, hours }: { e: Evento; now: number; spain: string; hours: { hour: string; places: string }[] }) {
  const [now, setNow] = useState(first);
  const [name, setName] = useState("");
  /** El nombre con el que se apuntó a otra sesión desde este navegador. */
  const [before, setBefore] = useState("");
  const [done, setDone] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const tell = useRef<HTMLDialogElement>(null);
  /** true: la ventana de apuntarse ya se puede cerrar. */
  const free = useRef(false);
  const tz = useSyncExternalStore(never, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => "");
  // En un Mac con Chrome la cita se descarga como archivo: ahí va primero Google Calendar, que se abre en una pestaña
  const apple = useSyncExternalStore(never, () => /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && !/Chrome|Firefox/.test(navigator.userAgent)), () => false);
  const key = `apuntado-${e.id}-${e.start}`;
  const over = now > e.closes;
  const live = !over && now >= e.opens;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    const saved = read(key);
    const kept = read(`${key}-cal`) === "1";
    // La ventana sale sola hasta que se apunta y toca su calendario, y no se puede cerrar antes (Pau, 31-12-2026). Con la clase empezada, no sale.
    const p = setTimeout(() => {
      if (saved) setName(saved);
      else setBefore(otra(key));
      if (saved && kept) { free.current = true; setDone(true); }
      else if (Date.now() < e.opens && !sheet.current?.open && !tell.current?.open) sheet.current?.showModal();
    }, 700);
    return () => { clearInterval(t); clearTimeout(p); };
  }, [e.opens, key]);

  useEffect(() => { if (live || over) { free.current = true; sheet.current?.close(); } }, [live, over]);

  const joined = (who: string) => { write(key, who); setName(who); };
  // Al tocar un calendario se cierra sola, un momento después para que el móvil abra la cita
  const keep = () => { write(`${key}-cal`, "1"); setTimeout(() => { free.current = true; setDone(true); sheet.current?.close(); }, 1200); };
  const local = tz && new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" }).format(e.start);
  const short = tz && new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" }).format(e.start);
  const hour = tz && new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit" }).format(e.start);
  const buttons = [
    <a key="a" href="/calendario" target="_blank" rel="noopener" onClick={keep} className={apple ? "ev-go" : "ev-alt"}>{apple ? "Añadir a mi calendario" : "iPhone, Mac u Outlook"}</a>,
    <a key="g" href="/google" target="_blank" rel="noopener" onClick={keep} className={apple ? "ev-alt" : "ev-go"}>{apple ? "Uso Google Calendar" : "Añadir a Google Calendar"}</a>,
  ];
  const share = `https://wa.me/?text=${encodeURIComponent(`Mira esta clase en directo de Pau Martí: ${e.full}. Apúntatela aquí: https://eventos.paumartifelip.com`)}`;

  const opens = tz ? `Se abre el ${short} a las ${hour}` : `Se abre: ${spain}`;

  return (
    <main className="ev-main">
      <header className="ev-head">
        {e.session && <p className="ev-part"><b>{e.session}</b><span>Clase nueva</span></p>}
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
            {!live && <button type="button" className={name ? "ev-alt" : "ev-go"} onClick={() => sheet.current?.showModal()}>{name ? "✓ Estás dentro · Ver mi entrada" : e.session ? `Apuntarme a la ${e.session.toLowerCase()}` : "Apuntarme gratis"}</button>}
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

      <dialog ref={sheet} className="ev-sheet" aria-labelledby="ev-t" onCancel={(x) => { if (!free.current) x.preventDefault(); }} onClose={() => { if (!free.current) sheet.current?.showModal(); }} onClick={(x) => { if (done && x.target === sheet.current) sheet.current?.close(); }}>
        <Apuntarse name={name} title={e.title} session={e.session} before={before} when={tz ? `${cap(local)}, ${hour}` : spain} zone={tz} device={deviceId} joined={joined} close={done ? () => sheet.current?.close() : undefined}>
          {apple ? buttons : [...buttons].reverse()}
        </Apuntarse>
      </dialog>
      <dialog ref={tell} className="ev-sheet" aria-labelledby="ev-p">
        <div><Problema name={name} device={deviceId} close={() => tell.current?.close()} /></div>
      </dialog>
    </main>
  );
}
