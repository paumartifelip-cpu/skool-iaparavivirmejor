"use client";

import { useState, useTransition } from "react";
import { apuntarme } from "@/lib/eventos/acciones";

const COLORS = ["#ff6a1a", "#f7d24f", "#2f6bff", "#1fb578", "#14161f"];
type Props = { name: string; title: string; when: string; zone: string; device: () => string; joined: (name: string) => void; close: () => void; children: React.ReactNode };

/** Dos pasos en la misma ventana: el nombre y, ya con su entrada sellada, el calendario (children: sus botones). */
export default function Apuntarse({ name, title, when, zone, device, joined, close, children }: Props) {
  const [busy, start] = useTransition();
  const [text, setText] = useState("");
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
        <p><b>Último paso:</b> guárdala en tu calendario para que te avise.</p>
        {children}
        <button type="button" className="ev-no" onClick={close}>Cerrar</button>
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
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/iconos/b-calendario@4x.webp" alt="" width={104} height={104} />
      <h2 id="ev-t">Apúntate a la clase</h2>
      <p>{when}. Es gratis.</p>
      <label>Tu nombre<input required maxLength={80} autoComplete="given-name" value={text} onChange={(e) => setText(e.target.value)} /></label>
      {bad && <p role="alert" className="ev-bad">{bad}</p>}
      <button type="submit" className="ev-go" disabled={busy}>{busy ? "Apuntándote…" : "Apuntarme gratis"}</button>
      <button type="button" className="ev-no" onClick={close}>Ahora no</button>
      <p className="ev-mute">Solo lo ve Pau. <a href="https://escuela.paumartifelip.com/legal/privacidad" target="_blank" rel="noopener">Privacidad</a></p>
    </form>
  );
}
