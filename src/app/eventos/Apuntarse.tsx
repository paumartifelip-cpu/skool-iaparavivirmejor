"use client";

import { useState, useTransition } from "react";
import { apuntarme } from "@/lib/eventos/acciones";

const COLORS = ["#ff6a1a", "#f7d24f", "#2f6bff", "#1fb578", "#14161f"];
type Props = { name: string; title: string; when: string; zone: string; device: () => string; joined: (name: string) => void; close?: () => void; children: React.ReactNode };

/** Dos pasos en la misma ventana: el nombre y, ya con su entrada sellada, el calendario (children: sus botones). Sin close, no hay forma de cerrarla. */
export default function Apuntarse({ name, title, when, zone, device, joined, close, children }: Props) {
  const [busy, start] = useTransition();
  const [text, setText] = useState("");
  const [mail, setMail] = useState("");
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
          <small>Entrada para</small>
          <b>{name}</b>
          <span>{title}</span>
          <span><strong>{when}</strong></span>
          <em>✓ Apuntado</em>
        </div>
        <p>Te avisaremos por correo antes de empezar. <b>Último paso:</b> guárdala también en tu calendario.</p>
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
          const r = await apuntarme(who, mail, device(), zone).catch(() => "No se ha enviado. Mira tu conexión y prueba otra vez.");
          setBad(r ?? "");
          if (!r) { setParty(true); joined(who); }
        });
      }}
    >
      <h2 id="ev-t">Reserva tu plaza gratis</h2>
      <label>Tu nombre<input required maxLength={80} autoComplete="given-name" value={text} onChange={(e) => setText(e.target.value)} /></label>
      <label>Tu correo<input required type="email" inputMode="email" maxLength={200} autoComplete="email" autoCapitalize="none" value={mail} onChange={(e) => setMail(e.target.value)} /></label>
      {bad && <p role="alert" className="ev-bad">{bad}</p>}
      <button type="submit" className="ev-go" disabled={busy}>{busy ? "Reservando…" : "Reservar mi plaza"}</button>
      <p className="ev-mute">Te avisamos desde 6 horas antes hasta que empieza. Puedes parar los avisos cuando quieras. <a href="https://escuela.paumartifelip.com/legal/privacidad" target="_blank" rel="noopener">Privacidad</a></p>
    </form>
  );
}
