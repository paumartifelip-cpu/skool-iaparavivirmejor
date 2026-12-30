"use client";

import { useEffect, useState } from "react";
import { mark } from "./vistas";

/** Apunta en este móvil que la clase se ha abierto. */
export function Vista({ slug, n }: { slug: string; n: number }) {
  useEffect(() => mark(slug, n), [slug, n]);
  return null;
}

/** El mensaje de la clase, con su botón para copiarlo y pegarlo en la IA. */
export default function Mensaje({ text, safety }: { text: string; safety?: string }) {
  const [state, setState] = useState<"" | "ok" | "no">("");
  const copy = () => navigator.clipboard.writeText(text).then(() => setState("ok")).catch(() => setState("no"));
  return (
    <section className="gr-card gr-msg">
      <h2>Mensaje para copiar</h2>
      <p>Cópialo y pégalo en Claude o en la IA que uses.</p>
      <button type="button" onClick={copy}>{state === "ok" ? "Copiado ✓" : "Copiar el mensaje"}</button>
      <p role="status">{state === "ok" ? "Ya lo tienes. Ahora pégalo en tu IA." : state === "no" ? "No se ha podido copiar. Mantén el dedo sobre el texto y elige Copiar." : ""}</p>
      <pre tabIndex={0} aria-label="Texto del mensaje">{text}</pre>
      {safety && <p className="gr-tip"><b>Importante:</b> {safety}</p>}
    </section>
  );
}
