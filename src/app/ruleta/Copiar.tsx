"use client";

import { useState } from "react";

/**
 * El archivo se crea aquí mismo, con el texto que ya ha llegado con el regalo. En .txt, que se abre en cualquier móvil y vale para todas las IA;
 * la marca del principio (BOM) es para que se vean bien las tildes.
 */
export function Descargar({ text, className }: { text: string; className: string }) {
  const [done, setDone] = useState(false);
  const save = () => {
    const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "edicion-de-videos-estilo-pau.txt";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setDone(true);
  };
  return <button type="button" onClick={save} className={className}>{done ? "Descargar otra vez" : "Descargar mi archivo"}</button>;
}

/** Por si la descarga falla (pasa dentro de Instagram o Facebook): copia el texto entero para pegarlo en el chat. */
export default function Copiar({ text }: { text: string }) {
  const [state, setState] = useState<"" | "ok" | "no">("");
  const copy = () => navigator.clipboard.writeText(text).then(() => setState("ok")).catch(() => setState("no"));
  return (
    <div className="mt-4 rounded-2xl bg-[#fff3cf] px-4 py-3 text-[17px] leading-snug">
      <p><b>¿No se descarga?</b> Copia el texto y pégalo en el chat de tu IA. Funciona igual.</p>
      <button type="button" onClick={copy} className="tr-press mt-3 min-h-[52px] w-full rounded-full bg-[#14161f] px-5 text-[17px] font-bold text-white">{state === "ok" ? "Copiado ✓" : "Copiar el texto"}</button>
      <p role="status" className={state ? "mt-2" : "sr-only"}>{state === "ok" ? "Ya lo tienes. Ahora pégalo en tu IA." : state === "no" ? "No se ha podido copiar. Abre esta página en Safari o en Chrome y prueba otra vez." : ""}</p>
    </div>
  );
}
