"use client";

import { useState, useTransition } from "react";
import { contarProblema } from "@/lib/eventos/acciones";

/** El cuadro para contar el problema antes de la clase. */
export default function Problema({ close, name: known, device }: { close: () => void; name: string; device: () => string }) {
  const [busy, start] = useTransition();
  const [bad, setBad] = useState("");
  const [sent, setSent] = useState(false);
  const [text, setText] = useState("");
  const [name, setName] = useState<string | null>(null);
  const who = name ?? known;
  if (sent)
    return (
      <>
        <h2 id="ev-p">✓ Pau ya lo tiene</h2>
        <p>Ven a la clase: se resuelven en directo todos los que dé tiempo.</p>
        <button type="button" className="ev-go" onClick={close}>Vale</button>
        <button type="button" className="ev-no" onClick={() => { setText(""); setSent(false); }}>Contar otro</button>
      </>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await contarProblema(who, text, device()).catch(() => "No se ha enviado. Mira tu conexión y prueba otra vez.");
          setBad(r ?? "");
          if (!r) setSent(true);
        });
      }}
    >
      <h2 id="ev-p">¿Qué problema tienes?</h2>
      <label>Tu problema<textarea required minLength={10} maxLength={2000} rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Por ejemplo: pierdo horas contestando los mismos mensajes" /></label>
      <label>Tu nombre<input required maxLength={80} autoComplete="given-name" value={who} onChange={(e) => setName(e.target.value)} /></label>
      <p className="ev-mute">Pau puede leerlo en voz alta en la clase, que se graba. No pongas datos privados. <a href="https://escuela.paumartifelip.com/legal/privacidad" target="_blank" rel="noopener">Privacidad</a></p>
      {bad && <p role="alert" className="ev-bad">{bad}</p>}
      <button type="submit" className="ev-go" disabled={busy}>{busy ? "Enviando…" : "Enviar a Pau"}</button>
      <button type="button" className="ev-no" onClick={close}>Ahora no</button>
    </form>
  );
}
