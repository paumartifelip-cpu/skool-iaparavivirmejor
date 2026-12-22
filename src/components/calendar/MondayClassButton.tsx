"use client";

import { useState, useTransition } from "react";
import Modal, { btnGhost, btnPrimary, inputCls } from "@/components/ui/Modal";
import { scheduleMondayClass } from "@/lib/core/client-actions";
import Bola from "@/components/ui/Bola";
import { onForm } from "@/lib/core/on-form";

const madrid = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("es-ES", { timeZone: "Europe/Madrid", ...o });

/**
 * Un clic para la clase de los lunes: el próximo lunes, de 19:00 a 20:30 (hora de España).
 * Solo hay que pegar el enlace de Zoom. Si esa clase ya existe, le cambia el enlace.
 */
export default function MondayClassButton({ startsAt, currentLink }: { startsAt: string; currentLink: string | null }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState(currentLink ?? "");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const raw = madrid(startsAt, { weekday: "long", day: "numeric", month: "long" });
  const day = raw.charAt(0).toUpperCase() + raw.slice(1); // «Lunes, 7 de diciembre»
  const end = new Date(Date.parse(startsAt) + 90 * 60000).toISOString();
  const hours = `${madrid(startsAt, { hour: "2-digit", minute: "2-digit" })} – ${madrid(end, { hour: "2-digit", minute: "2-digit" })}`;

  function submit() {
    setError(null);
    start(async () => {
      try {
        await scheduleMondayClass(link);
        setDone(true);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  return (
    <>
      <button
        onClick={() => (setOpen(true), setDone(false))}
        className="rounded-full max-sm:min-h-12 bg-[#0a84ff] px-5 py-2.5 text-[15px] font-semibold text-white shadow-[0_8px_20px_-6px_rgba(10,132,255,.6)] transition hover:brightness-110"
      >
        Clase del lunes
      </button>
      {open && (
        <Modal title={done ? "¡Clase programada!" : "Clase del lunes"} onClose={() => setOpen(false)}>
          {done ? (
            <div className="space-y-4 text-center">
              <Bola name="calendario" size={56} className="mx-auto block" />
              <p className="text-[16px]">
                La clase del <b>{raw}</b>, de <b>{hours}</b> (hora de España), ya está en el calendario con su enlace de Zoom.
              </p>
              <button className={btnPrimary} onClick={() => setOpen(false)}>
                Listo
              </button>
            </div>
          ) : (
            <form
              onSubmit={onForm(submit)}
              className="space-y-4"
            >
              <div className="rounded-2xl bg-[#0a84ff]/10 px-4 py-3 text-[15px]">
                <b>{day}</b> · {hours} <span className="text-mute">(hora de España · 1 h 30 min)</span>
                {currentLink && <p className="mt-1 text-[13px] text-mute">Esta clase ya está creada: se le cambiará el enlace.</p>}
              </div>
              <label className="block">
                <span className="mb-1.5 block text-[14px] font-semibold">Enlace de Zoom</span>
                <input
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https://us02web.zoom.us/j/…"
                  className={inputCls}
                  autoFocus
                  required
                  inputMode="url"
                />
              </label>
              {error && <p className="text-[14px] text-badge">{error}</p>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setOpen(false)} className={btnGhost}>
                  Cancelar
                </button>
                <button disabled={pending || !link.trim()} className={btnPrimary}>
                  {pending ? "Programando…" : "Programar clase"}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
