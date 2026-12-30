"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Evento } from "@/lib/eventos/datos";

const never = () => () => {};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Lo que falta, en palabras: «1 día y 3 h», «2 h y 10 min», «4 min». */
function left(ms: number) {
  const m = Math.max(1, Math.ceil(ms / 60e3));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), r = m % 60;
  if (d) return `${d} ${d === 1 ? "día" : "días"}${h ? ` y ${h} h` : ""}`;
  return h ? `${h} h${r ? ` y ${r} min` : ""}` : `${r} min`;
}

export default function Clase({ e, now: first, spain }: { e: Evento; now: number; spain: string }) {
  const [now, setNow] = useState(first);
  const [added, setAdded] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const tz = useSyncExternalStore(never, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => "");
  const apple = useSyncExternalStore(never, () => /iPhone|iPad|Macintosh/.test(navigator.userAgent), () => false);
  const key = `evento-${e.id}-${e.start}`;
  const over = now > e.closes;
  const live = !over && now >= e.opens;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    const saved = (() => { try { return localStorage.getItem(key) === "1"; } catch { return false; } })();
    // La ventana sale sola la primera vez; si ya la apuntó, o la clase ha empezado, no.
    const p = setTimeout(() => {
      if (saved) setAdded(true);
      else if (Date.now() < e.opens && !sheet.current?.open) sheet.current?.showModal();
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
  const hour = tz && new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit" }).format(e.start);
  const buttons = [
    <a key="a" href="/calendario" onClick={add} className={apple ? "ev-go" : "ev-alt"}>{apple ? "Añadir a mi calendario" : "iPhone, Mac u Outlook"}</a>,
    <a key="g" href="/google" target="_blank" rel="noopener" onClick={add} className={apple ? "ev-alt" : "ev-go"}>{apple ? "Uso Google Calendar" : "Añadir a Google Calendar"}</a>,
  ];
  const share = `https://wa.me/?text=${encodeURIComponent(`Mira esta clase en directo de Pau Martí: ${e.title}. Apúntatela aquí: https://eventos.paumartifelip.com`)}`;

  return (
    <main className="ev-main">
      <h1>{e.title}</h1>
      <p className="ev-lead">{e.lead}</p>

      <section className="ev-card">
        {over ? (
          <>
            <h2>Esta clase ya ha terminado</h2>
            {e.replay ? <a className="ev-go" href={e.replay}>Ver la grabación</a> : <p>Guarda este enlace: aquí saldrá la próxima.</p>}
          </>
        ) : (
          <>
            <p className="ev-day">{tz ? cap(local) : spain}</p>
            {tz && <p className="ev-hour">{hour}<span>{tz === "Europe/Madrid" ? "hora de España" : "en tu país"}</span></p>}
            {tz && tz !== "Europe/Madrid" && <p className="ev-mute">En España: {spain}</p>}
            {live ? (
              <>
                <p className="ev-now" role="status">{now < e.start ? `Empieza en ${left(e.start - now)}. Ya puedes entrar.` : "Estamos en directo"}</p>
                <a className="ev-go" href="/entrar">Entrar en la clase</a>
              </>
            ) : (
              <>
                <p className="ev-now">Faltan {left(e.start - now)}</p>
                {added && <p className="ev-ok" role="status">✓ Cuando la guardes en tu calendario, ya está. Se entra desde ahí o desde esta página.</p>}
                <button type="button" className={added ? "ev-alt" : "ev-go"} onClick={() => sheet.current?.showModal()}>{added ? "Volver a añadirla" : "Apuntarla en mi calendario"}</button>
                <p className="ev-mute">El botón para entrar sale aquí 15 minutos antes.</p>
              </>
            )}
          </>
        )}
      </section>

      {e.points.length > 0 && !over && <ul className="ev-points">{e.points.map((p) => <li key={p}>{p}</li>)}</ul>}
      {e.form && !over && <a className="ev-row" href={e.form} target="_blank" rel="noopener">Cuéntame tu problema antes de la clase</a>}
      {!over && <a className="ev-row" href={share} target="_blank" rel="noopener">Invitar a un amigo por WhatsApp</a>}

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
    </main>
  );
}
