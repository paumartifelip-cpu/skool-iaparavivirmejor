"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Modal, { btnGhost, btnPrimary, inputCls } from "@/components/Modal";
import RichTextEditor from "@/components/RichTextEditor";
import { savePost } from "@/lib/client-actions";
import type { Category } from "@/lib/social";

export type EditablePost = { id: string; title: string; body: string; category_id: string | null };

/** Caja «Escribe algo…» que abre el editor; también sirve para editar (`post` + `onClose`). */
export default function PostComposer({
  user,
  categories,
  isAdmin,
  post,
  onClose,
  defaultCategory,
}: {
  user?: { name: string; avatar: string | null };
  categories: Category[];
  isAdmin: boolean;
  post?: EditablePost;
  onClose?: () => void;
  defaultCategory?: string;
}) {
  const [open, setOpen] = useState(!!post);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const usable = categories.filter((c) => isAdmin || !c.admins_only);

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
          className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3.5 text-left text-[17px] text-mute shadow-[0_1px_2px_rgba(0,0,0,.04)] hover:border-[#cfcfcf]"
        >
          {user.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar} alt="" className="h-10 w-10 rounded-full object-cover" />
          ) : (
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[#ececf0] font-bold text-ink-2">{user.name[0]}</span>
          )}
          Escribe algo…
        </button>
      )}
      {open && (
        <Modal title={post ? "Editar publicación" : "Nueva publicación"} onClose={close} wide>
          <form action={submit} className="space-y-4">
            {post && <input type="hidden" name="id" value={post.id} />}
            <input name="title" defaultValue={post?.title} placeholder="Título" required maxLength={200} className={`${inputCls} text-lg font-bold`} autoFocus />
            <RichTextEditor name="body" initial={post?.body ?? ""} placeholder="Escribe algo… (pega un enlace de YouTube y se convierte en vídeo)" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <select name="category_id" defaultValue={post?.category_id ?? defaultCategory ?? usable[0]?.id ?? ""} className={`${inputCls} w-auto`}>
                <option value="">Sin categoría</option>
                {usable.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.name}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <button type="button" onClick={close} className={btnGhost}>
                  Cancelar
                </button>
                <button disabled={pending} className={btnPrimary}>
                  {pending ? "Publicando…" : post ? "Guardar" : "Publicar"}
                </button>
              </div>
            </div>
            {error && <p className="text-sm text-badge">{error}</p>}
          </form>
        </Modal>
      )}
    </>
  );
}
