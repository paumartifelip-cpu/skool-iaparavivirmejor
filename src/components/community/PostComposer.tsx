"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import Modal, { btnGhost, btnPrimary, inputCls, modalFoot } from "@/components/ui/Modal";
import RichTextEditor from "@/components/ui/RichTextEditor";
import { savePost } from "@/lib/core/client-actions";
import type { Category } from "@/lib/community/social";
import { initial } from "@/lib/core/initial";

export type EditablePost = { id: string; title: string; body: string; category_id: string | null };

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
        close();
        if (!post) router.push(`/community/${id}`);
        else router.refresh();
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  return (
    <>
      {!post && user && (
        <button
          onClick={() => setOpen(true)}
          className="group flex w-full items-center gap-4 rounded-[26px] bg-white/85 px-4 py-3.5 text-left max-sm:min-h-[52px] max-sm:gap-3 max-sm:rounded-full max-sm:bg-white max-sm:py-1.5 max-sm:pl-1.5 shadow-[0_1px_2px_rgba(0,0,0,.04),0_10px_30px_rgba(0,0,0,.05)] max-sm:shadow-none ring-1 ring-black/[.04] max-sm:ring-black/[.08] backdrop-blur-xl max-sm:backdrop-blur-none transition hover:shadow-[0_18px_40px_rgba(0,0,0,.09)]"
        >
          {/* En el móvil, como un campo de texto (estilo Skool): tu foto y «Escribe algo» en gris */}
          {user.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar} alt="" className="h-11 w-11 rounded-full object-cover max-sm:h-10 max-sm:w-10" />
          ) : (
            <span className="grid h-11 w-11 max-sm:h-10 max-sm:w-10 place-items-center rounded-full bg-[#ececf0] font-bold text-ink-2">{initial(user.name)}</span>
          )}
          <span className="flex-1 text-[17px] text-mute max-sm:hidden">¿Qué has aprendido hoy, {user.name.split(" ")[0]}?</span>
          <span className="flex-1 text-[17px] text-mute sm:hidden">Escribe algo</span>
          <span className="rounded-full bg-ink px-5 py-2 max-sm:hidden text-[15px] font-semibold text-white transition group-hover:scale-[1.03]">Publicar</span>
        </button>
      )}
      {open && (
        <Modal title={post ? "Editar publicación" : "Nueva publicación"} onClose={close} wide>
          <form action={submit} className="space-y-4 max-sm:space-y-2">
            {post && <input type="hidden" name="id" value={post.id} />}
            <input name="title" defaultValue={post?.title} placeholder="Título (si quieres)" maxLength={200} className={`${inputCls} text-lg font-bold ${withTitle ? "" : "max-sm:hidden"}`} />
            <RichTextEditor name="body" initial={post?.body ?? ""} placeholder="Escribe algo… (pega un enlace de YouTube y se convierte en vídeo)" />
            {!withTitle && (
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
