"use client";

import { useState, useTransition } from "react";
import Modal, { btnGhost, btnPrimary, inputCls, modalFoot } from "@/components/ui/Modal";
import RichTextEditor from "@/components/ui/RichTextEditor";
import UploadButton from "@/components/ui/UploadButton";
import { deleteEvent, saveEvent } from "@/lib/core/client-actions";
import { onForm } from "@/lib/core/on-form";
import type { EventRow } from "@/lib/community/social";

/** "2026-12-02T18:00" en hora local a partir de un ISO. */
function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function EventForm({ event, day, onClose }: { event?: EventRow; day?: Date; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [cover, setCover] = useState(event?.cover ?? "");
  const initialStart = event
    ? toLocalInput(event.starts_at)
    : toLocalInput(new Date((day ?? new Date()).setHours(18, 0, 0, 0)).toISOString());

  function submit(form: FormData) {
    // El navegador sabe la zona horaria: convertimos la hora local a ISO (UTC) antes de enviarla.
    const local = String(form.get("local_start") ?? "");
    form.set("starts_at", local ? new Date(local).toISOString() : "");
    setError(null);
    start(async () => {
      try {
        await saveEvent(form);
        onClose();
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  return (
    <Modal title={event ? "Editar evento" : "Nuevo evento"} onClose={onClose} wide pantalla>
      <form onSubmit={onForm(submit)} className="space-y-4">
        {event && <input type="hidden" name="id" value={event.id} />}
        <input type="hidden" name="cover" value={cover} />
        <Field label="Título">
          <input name="title" defaultValue={event?.title} required maxLength={200} className={inputCls} placeholder="Directo semanal de preguntas" autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Empieza (tu hora)">
            <input type="datetime-local" name="local_start" defaultValue={initialStart} required className={inputCls} />
          </Field>
          <Field label="Duración">
            <select name="duration_min" defaultValue={event?.duration_min ?? 60} className={inputCls}>
              {[15, 30, 45, 60, 90, 120, 180, 240].map((m) => (
                <option key={m} value={m}>
                  {m < 60 ? `${m} min` : `${m / 60} h`}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Se repite">
            <select name="recurrence" defaultValue={event?.recurrence ?? "none"} className={inputCls}>
              <option value="none">No</option>
              <option value="weekly">Cada semana</option>
            </select>
          </Field>
        </div>
        <Field label="Enlace (Zoom, Meet, YouTube…)">
          <input name="link" defaultValue={event?.link ?? ""} className={inputCls} placeholder="https://meet.google.com/…" />
        </Field>
        <Field label="De qué vamos a hablar (sale al compartir por WhatsApp)">
          <textarea name="topic" defaultValue={event?.topic ?? ""} maxLength={500} rows={2} className={inputCls} placeholder="Una o dos frases: el tema de la clase" />
        </Field>
        <Field label="Descripción">
          <RichTextEditor name="description" initial={event?.description ?? ""} placeholder="De qué va el evento, qué hay que preparar…" />
        </Field>
        <div className="flex items-center gap-3">
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" className="h-16 w-28 rounded-lg object-cover" />
          )}
          <UploadButton kind="image" label={cover ? "Cambiar portada" : "Subir portada (opcional)"} onUploaded={(url) => setCover(url)} />
          {cover && (
            <button type="button" onClick={() => setCover("")} className="text-sm text-mute hover:text-badge">
              Quitar
            </button>
          )}
        </div>
        {error && <p className="text-sm text-badge">{error}</p>}
        <div className={`flex items-center justify-between pt-2 ${modalFoot}`}>
          {event ? (
            <button
              type="button"
              className="text-[15px] text-badge hover:underline max-sm:min-h-12"
              onClick={() =>
                confirm(event.recurrence === "weekly" ? "¿Borrar este evento y todas sus repeticiones?" : "¿Borrar este evento?") &&
                start(async () => {
                  try {
                    await deleteEvent(event.id);
                    onClose();
                  } catch (e) {
                    setError((e as Error).message);
                  }
                })
              }
            >
              Borrar evento
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className={btnGhost}>
              Cancelar
            </button>
            <button disabled={pending} className={btnPrimary}>
              {pending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-ink-2">{label}</span>
      {children}
    </label>
  );
}
