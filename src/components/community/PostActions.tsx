"use client";

import { useState, useTransition } from "react";
import { deletePost, togglePin } from "@/lib/core/client-actions";
import type { Category } from "@/lib/community/social";
import PostComposer, { type EditablePost } from "./PostComposer";

export default function PostActions({
  post,
  pinned,
  canEdit,
  isAdmin,
  categories,
}: {
  post: EditablePost;
  pinned: boolean;
  canEdit: boolean;
  isAdmin: boolean;
  categories: Category[];
}) {
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [, start] = useTransition();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      try {
        await fn();
      } catch (e) {
        if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
        alert((e as Error).message);
      }
    });
  if (!canEdit && !isAdmin) return null;
  return (
    <div className="relative">
      <button onClick={() => setMenu((m) => !m)} className="grid h-9 w-9 max-sm:h-12 max-sm:w-12 place-items-center rounded-full text-xl text-mute hover:bg-page" aria-label="Opciones">
        ⋯
      </button>
      {menu && (
        <div className="absolute right-0 top-10 max-sm:top-12 z-20 w-48 max-sm:w-60 rounded-xl border border-line bg-white py-2 shadow-lg" onMouseLeave={() => setMenu(false)}>
          {canEdit && (
            <Item onClick={() => (setMenu(false), setEditing(true))}>Editar</Item>
          )}
          {isAdmin && <Item onClick={() => (setMenu(false), run(() => togglePin(post.id)))}>{pinned ? "Desfijar" : "📌 Fijar arriba"}</Item>}
          <Item
            danger
            onClick={() => {
              setMenu(false);
              if (confirm("¿Borrar esta publicación y sus comentarios?")) run(() => deletePost(post.id));
            }}
          >
            Borrar
          </Item>
        </div>
      )}
      {editing && <PostComposer post={post} categories={categories} isAdmin={isAdmin} onClose={() => setEditing(false)} />}
    </div>
  );
}

function Item({ onClick, children, danger }: { onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`block w-full px-4 py-2 max-sm:min-h-12 text-left text-[15px] hover:bg-page ${danger ? "text-badge" : ""}`}>
      {children}
    </button>
  );
}
