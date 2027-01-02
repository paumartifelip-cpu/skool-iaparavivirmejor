"use client";

import { useState, useTransition } from "react";
import { apuntarme } from "@/lib/eventos/acciones";

const COLORS = ["#ff6a1a", "#f7d24f", "#2f6bff", "#1fb578", "#14161f"];
type Props = { name: string; title: string; session?: string; /** Su nombre, si ya se apuntó a otra sesión */ before: string; when: string; zone: string; device: () => string; joined: (name: string) => void; close?: () => void; children: React.ReactNode };

/** Dos pasos en la misma ventana: el nombre y, ya con su entrada sellada, el calendario (children: sus botones). Sin close, no hay forma de cerrarla. */
export default function Apuntarse({ name, title, session, before, when, zone, device, joined, close, children }: Props) {
  const [busy, start] = useTransition();
  const [typed, setText] = useState<string | null>(null);
  const text = typed ?? before;
  const [bad, setBad] = useState("");
  const [party, setParty] = useState(false);

  if (name)
    return (
      <div className={party ? "ev-party" : undefined}>
        {party && (
          <div className="ev-confetti" aria-hidden>
            {Array.from({ length: 36 }, (_, i) => (
              <i key={i} style={{ left: `${(i * 37) % 100}%`, background: COLORS[i % 5], animationDelay: `${(i % 9) * 70 + 350}ms`, ["--x" as string]: `${((i * 53) % 120) - 60}px`, ["--r" as string]: `${(i * 97) % 720}deg` }} />
            ))}
          </div>
        )}
        <h2 id="ev-t" role="status">¡Estás dentro, {name.split(" ")[0]}!</h2>
        <div className="ev-ticket">
          {session && <strong className="ev-ticket-part">{session}</strong>}
          <small>Entrada para</small>
          <b>{name}</b>
          <span>{title}</span>
          <span><strong>{when}</strong></span>
          <em>✓ Apuntado</em>
        </div>
        <p><b>Último paso:</b> guárdala en tu calendario para que te avise.</p>
        {children}
        {close && <button type="button" className="ev-no" onClick={close}>Cerrar</button>}
      </div>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const who = text.trim().replace(/\s+/g, " ");
        start(async () => {
          const r = await apuntarme(who, device(), zone).catch(() => "No se ha enviado. Mira tu conexión y prueba otra vez.");
          setBad(r ?? "");
          if (!r) { setParty(true); joined(who); }
        });
      }}
    >
      {session && (
        <>
          <p className="ev-part"><b>{session}</b><span>Clase nueva</span></p>
          <p className="ev-day">{when}</p>
          <p>{before ? `${before.split(" ")[0]}, ya te apuntaste a la anterior. Esta es otra clase: apúntate también.` : "¿Ya te apuntaste a la anterior? Esta es otra clase: apúntate también."}</p>
        </>
      )}
      <label><span id="ev-t" className="ev-ask">Tu nombre</span><input required maxLength={80} autoComplete="given-name" value={text} onChange={(e) => setText(e.target.value)} /></label>
      {bad && <p role="alert" className="ev-bad">{bad}</p>}
      <button type="submit" className="ev-go" disabled={busy}>{busy ? "Apuntándote…" : session ? `Apuntarme a la ${session.toLowerCase()}` : "Apuntarme gratis"}</button>
      <p className="ev-mute">Solo lo ve Pau. <a href="https://escuela.paumartifelip.com/legal/privacidad" target="_blank" rel="noopener">Privacidad</a></p>
    </form>
  );
}
