"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import Modal, { btnGhost, btnPrimary, inputCls, modalFoot } from "@/components/ui/Modal";
import { savePost } from "@/lib/core/client-actions";
import type { Category } from "@/lib/community/social";
import { onForm } from "@/lib/core/on-form";
import { goingAway } from "@/lib/core/use-back-close";
import { initial } from "@/lib/core/initial";

export type EditablePost = { id: string; title: string; body: string; category_id: string | null };

/** Borrador de la publicación nueva: si la ventana se cierra sin querer (tocar fuera, el gesto de volver), no se pierde lo escrito. */
const DRAFT = "borrador:publicacion";
type Draft = { title: string; body: string };
function readDraft(): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) ?? "null") as Draft | null;
    return d && (d.title || d.body) ? d : null;
  } catch {
    return null;
  }
}
function saveDraft(part: Partial<Draft>) {
  try {
    const d = { title: "", body: "", ...readDraft(), ...part };
    const empty = !d.title.trim() && !d.body.replace(/<[^>]*>|&nbsp;/g, "").trim() && !/<(img|iframe)\b/i.test(d.body);
    if (empty) localStorage.removeItem(DRAFT);
    else localStorage.setItem(DRAFT, JSON.stringify(d));
  } catch {}
}

// El editor se descarga al abrir la ventana, no con la página
const loadEditor = () => import("@/components/ui/RichTextEditor");
const RichTextEditor = dynamic(loadEditor, { loading: () => <div className="min-h-[220px] rounded-xl bg-black/[.03]" aria-busy="true" /> });

/** Caja «Escribe algo…» que abre el editor; también sirve para editar (`post` + `onClose`). */
export default function PostComposer({
  user,
  post,
  onClose,
}: {
  user?: { name: string; avatar: string | null };
  /** De momento no se usan (un solo canal); se dejan para poder volver a los temas. */
  categories: Category[];
  isAdmin: boolean;
  post?: EditablePost;
  onClose?: () => void;
  defaultCategory?: string;
}) {
  const [open, setOpen] = useState(!!post);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // En el móvil el título se añade con un botón (casi nadie lo pone)
  const [withTitle, setWithTitle] = useState(!!post?.title);
  const router = useRouter();
  // La historia «Comparte» de arriba abre este mismo editor
  useEffect(() => {
    if (post) return;
    const o = () => setOpen(true);
    window.addEventListener("compose:open", o);
    return () => window.removeEventListener("compose:open", o);
  }, [post]);

  function close() {
    setOpen(false);
    setError(null);
    onClose?.();
  }

  function submit(form: FormData) {
    setError(null);
    start(async () => {
      try {
        const id = await savePost(form);
        if (!post) saveDraft({ title: "", body: "" });
        // La ventana se cierra y la publicación nueva ocupa su sitio (sin esto, el «atrás» de la ventana anulaba el viaje)
        if (!post) goingAway();
        close();
        if (!post) router.replace(`/community/${id}`);
        else router.refresh();
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  // Solo al escribir una nueva (al editar, manda lo publicado)
  const draft = open && !post ? readDraft() : null;
  return (
    <>
      {/* Móvil (maqueta B de Pau): botón oscuro flotante «Escribir», justo encima de la barra de abajo (sin taparla) */}
      {!post && user && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+72px)] right-5 z-20 flex h-14 items-center gap-2 rounded-full bg-[#14161f] pl-5 pr-6 [font-size:18px] font-extrabold text-white shadow-[0_6px_16px_-6px_rgba(0,0,0,.45)] active:bg-black sm:hidden"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" />
          </svg>
          Escribir
        </button>
      )}
      {!post && user && (
        <button
          onClick={() => setOpen(true)}
          className="group flex max-sm:hidden w-full items-center gap-4 rounded-[26px] bg-white/85 px-4 py-3.5 text-left max-sm:min-h-[52px] max-sm:gap-3 max-sm:rounded-full max-sm:bg-white max-sm:py-1.5 max-sm:pl-1.5 shadow-[0_1px_2px_rgba(0,0,0,.04),0_10px_30px_rgba(0,0,0,.05)] max-sm:shadow-none ring-1 ring-black/[.04] max-sm:ring-black/[.08] backdrop-blur-xl max-sm:backdrop-blur-none transition hover:shadow-[0_18px_40px_rgba(0,0,0,.09)]"
        >
          {/* En el móvil, como un campo de texto (estilo Skool): tu foto y «Escribe algo» en gris */}
          {user.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar} alt="" className="h-11 w-11 rounded-full object-cover max-sm:h-10 max-sm:w-10" />
          ) : (
            <span className="grid h-11 w-11 max-sm:h-10 max-sm:w-10 place-items-center rounded-full bg-[#ececf0] font-bold text-ink-2">{initial(user.name)}</span>
          )}
          <span className="min-w-0 flex-1 truncate text-[17px] text-mute max-sm:hidden">¿Qué has aprendido hoy, {user.name.split(" ")[0]}?</span>
          <span className="flex-1 text-[17px] text-mute sm:hidden">Escribe algo</span>
          <span className="rounded-full bg-ink px-5 py-2 max-sm:hidden text-[15px] font-semibold text-white transition group-hover:scale-[1.03]">Publicar</span>
        </button>
      )}
      {open && (
        <Modal title={post ? "Editar publicación" : "Nueva publicación"} onClose={close} wide>
          <form onSubmit={onForm(submit)} className="space-y-4 max-sm:space-y-2">
            {post && <input type="hidden" name="id" value={post.id} />}
            <input
              name="title"
              defaultValue={post?.title ?? draft?.title}
              onChange={post ? undefined : (e) => saveDraft({ title: e.target.value })}
              placeholder="Título (si quieres)"
              maxLength={200}
              className={`${inputCls} text-lg font-bold ${withTitle || draft?.title ? "" : "max-sm:hidden"}`}
            />
            <RichTextEditor
              name="body"
              uploadKind="public"
              initial={post?.body ?? draft?.body ?? ""}
              onChange={post ? undefined : (html) => saveDraft({ body: html })}
              placeholder="Escribe algo… (pega un enlace de YouTube y se convierte en vídeo)"
            />
            {!withTitle && !draft?.title && (
              <button type="button" onClick={() => setWithTitle(true)} className="min-h-12 px-1 text-[15px] font-medium text-[#0060c7] sm:hidden">
                + Poner un título
              </button>
            )}
            {error && <p className="text-sm text-badge sm:hidden">{error}</p>}
            <div className={`flex flex-wrap items-center justify-between gap-3 ${modalFoot}`}>
              {/* De momento la comunidad es un solo canal: no se elige tema (al editar se conserva el que tuviera) */}
              <input type="hidden" name="category_id" value={post?.category_id ?? ""} />
              <span className="max-sm:hidden" />
              <div className="flex gap-2 max-sm:w-full">
                <button type="button" onClick={close} className={`${btnGhost} max-sm:hidden`}>
                  Cancelar
                </button>
                <button disabled={pending} className={`${btnPrimary} max-sm:w-full max-sm:bg-[#0071e3] max-sm:text-[18px]`}>
                  {pending ? "Publicando…" : post ? "Guardar" : "Publicar"}
                </button>
              </div>
            </div>
            {error && <p className="text-sm text-badge max-sm:hidden">{error}</p>}
          </form>
        </Modal>
      )}
    </>
  );
}
