"use client";

import { useState, useTransition } from "react";
import Modal, { btnGhost, btnPrimary, inputCls } from "@/components/ui/Modal";
import RichTextEditor from "@/components/ui/RichTextEditor";
import UploadButton from "@/components/ui/UploadButton";
import type { Community } from "@/lib/courses/queries";
import { updateAbout } from "@/lib/core/client-actions";
import { onForm } from "@/lib/core/on-form";

export default function AboutEditor({ c }: { c: Community }) {
  const [open, setOpen] = useState(false);
  const [media, setMedia] = useState(c.about_media ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button onClick={() => (setMedia(c.about_media ?? ""), setOpen(true))} className="rounded-full border border-line bg-white px-4 py-2 text-[15px] font-medium hover:bg-page">
        Editar portada
      </button>
      {open && (
        <Modal title="Editar la portada pública" onClose={() => setOpen(false)} wide pantalla>
          <form
            onSubmit={onForm((f) =>
              start(async () => {
                setError(null);
                try {
                  await updateAbout(f);
                  setOpen(false);
                } catch (e) {
                  setError((e as Error).message);
                }
              }),
            )}
            className="space-y-4"
          >
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-ink-2">Vídeo o imagen principal</span>
              <div className="flex gap-2">
                <input name="about_media" value={media} onChange={(e) => setMedia(e.target.value)} placeholder="Pega un enlace de YouTube o sube una imagen" className={inputCls} />
                <UploadButton kind="public" label="Subir imagen" onUploaded={(u) => setMedia(u)} />
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-ink-2">Frase de presentación</span>
              <textarea name="description" defaultValue={c.description ?? ""} maxLength={300} rows={2} className={inputCls} />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-ink-2">Precio (texto libre)</span>
              <input name="price_text" defaultValue={c.price_text} maxLength={120} placeholder="Gratis · 29 €/mes · …" className={inputCls} />
            </label>
            <div>
              <span className="mb-1 block text-sm font-medium text-ink-2">Todo lo que incluye</span>
              <RichTextEditor name="about_html" initial={c.about_html} placeholder="Qué incluye la comunidad, para quién es…" />
            </div>
            {error && <p className="text-sm text-badge">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className={btnGhost}>
                Cancelar
              </button>
              <button disabled={pending} className={btnPrimary}>
                {pending ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
