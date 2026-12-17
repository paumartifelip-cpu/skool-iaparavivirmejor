"use client";

import { useState } from "react";
import Modal from "@/components/ui/Modal";
import { saveEventTopic } from "@/lib/core/client-actions";
import { whatsappLink } from "@/lib/community/whatsapp";
import { liveShareText, liveShareWhatsapp, topicFromText, type ShareableClass } from "@/lib/community/live-share";

/** El logo de WhatsApp (el bocadillo con el teléfono). */
function WaIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.23 3.7 8.23 8.24 0 4.55-3.7 8.24-8.24 8.24Zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.13-.56-1.35-.76-1.84-.2-.48-.41-.42-.56-.43h-.48a.92.92 0 0 0-.66.31c-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z" />
    </svg>
  );
}

/** Verde oscuro (#0b6b3a) con texto blanco: se distingue por el icono y la forma, no solo por el color. */
const waBtn =
  "inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-[#0b6b3a] px-5 py-3 text-[16px] font-semibold text-white transition hover:bg-[#095a31] active:scale-[.98]";

/**
 * «Compartir por WhatsApp» de una clase en directo.
 * Alumnos: va directo a WhatsApp con el mensaje ya escrito. Pau (admin): ve el mensaje entero y lo escribe ahí mismo
 * (Pau, 17-12-2026); lo que pone en «De qué vamos a hablar:» se guarda para cuando lo compartan los alumnos.
 */
export default function ShareLive({ ev, start, isAdmin, className = "" }: { ev: ShareableClass; start: number; isAdmin: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const site = typeof window === "undefined" ? "" : window.location.origin;
  if (!isAdmin)
    return (
      <a href={liveShareWhatsapp(ev, start, site)} target="_blank" rel="noopener noreferrer" className={`${waBtn} ${className}`} data-share="whatsapp">
        <WaIcon /> Compartir por WhatsApp
      </a>
    );
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${waBtn} ${className}`} data-share="whatsapp">
        <WaIcon /> Compartir por WhatsApp
      </button>
      {open && <AdminShare ev={ev} start={start} site={site} onClose={() => setOpen(false)} />}
    </>
  );
}

function AdminShare({ ev, start, site, onClose }: { ev: ShareableClass; start: number; site: string; onClose: () => void }) {
  const first = () => liveShareText(ev, start, site, ev.topic, true);
  const [text, setText] = useState(first);
  const [saved, setSaved] = useState(ev.topic ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function save() {
    const topic = topicFromText(text);
    if (topic === saved.trim()) return;
    setSaved(topic);
    saveEventTopic(ev.id, topic).catch((e: Error) => {
      setSaved("");
      setMsg({ ok: false, text: e.message });
    });
  }

  return (
    <Modal title="Compartir por WhatsApp" onClose={onClose} pantalla>
      <div className="space-y-4 max-sm:overflow-y-auto max-sm:px-4 max-sm:pb-[calc(env(safe-area-inset-bottom)+16px)]">
        <label className="block">
          <span className="mb-1 block text-[16px] font-semibold">Así queda el mensaje</span>
          <span className="mb-2 block text-[14px] text-mute">Escribe aquí mismo: cambia lo que quieras. Lo que pongas en «De qué vamos a hablar» les saldrá también a los alumnos.</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={2000}
            rows={15}
            data-share-preview
            className="w-full rounded-2xl bg-[#e7f6ea] p-4 text-[16px] leading-snug text-[#14161f] outline-none ring-1 ring-[#0b6b3a]/25 focus:ring-2 focus:ring-[#0b6b3a]"
          />
        </label>
        {text !== first() && (
          <button type="button" onClick={() => setText(first())} className="text-[15px] font-semibold text-mute underline">
            Volver al mensaje de antes
          </button>
        )}
        {!ev.link && <p className="text-[14px] font-semibold text-badge">Esta clase aún no tiene enlace de Zoom: ponlo en «Editar».</p>}
        {msg && <p className={`text-[15px] font-semibold ${msg.ok ? "text-[#0b6b3a]" : "text-badge"}`}>{msg.ok ? "✓ " : ""}{msg.text}</p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          <a href={whatsappLink(text)} target="_blank" rel="noopener noreferrer" onClick={save} className={`${waBtn} flex-1`}>
            <WaIcon /> Enviar por WhatsApp
          </a>
          <button
            type="button"
            onClick={async () => {
              save();
              try {
                await navigator.clipboard.writeText(text);
                setMsg({ ok: true, text: "Mensaje copiado. Pégalo donde quieras." });
              } catch {
                setMsg({ ok: false, text: "No se ha podido copiar. Usa «Enviar por WhatsApp»." });
              }
            }}
            className="min-h-[50px] rounded-full border border-line px-5 text-[16px] font-semibold hover:bg-page"
          >
            Copiar el mensaje
          </button>
        </div>
      </div>
    </Modal>
  );
}
