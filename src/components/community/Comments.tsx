"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import Avatar from "@/components/ui/Avatar";
import { levelFor } from "@/lib/rewards/levels";
import { addComment, deleteComment } from "@/lib/core/client-actions";
import LikeButton from "./LikeButton";

export type CommentView = {
  id: string;
  parent_id: string | null;
  body: string;
  when: string;
  user_id: string;
  user_name: string;
  user_avatar: string | null;
  user_points: number;
  likes: number;
  liked: number;
};

export default function Comments({
  postId,
  comments,
  me,
}: {
  postId: string;
  comments: CommentView[];
  me: { id: string; name: string; avatar: string | null; isAdmin: boolean };
}) {
  const roots = comments.filter((c) => !c.parent_id);
  const replies = (id: string) => comments.filter((c) => c.parent_id === id);
  return (
    <section id="comentarios" className="space-y-5">
      <CommentBox postId={postId} me={me} placeholder="Escribe un comentario…" />
      {roots.map((c) => (
        <div key={c.id}>
          <CommentItem c={c} postId={postId} me={me} />
          <div className="ml-12 mt-3 space-y-3 border-l-2 border-line pl-4">
            {replies(c.id).map((r) => (
              <CommentItem key={r.id} c={r} postId={postId} me={me} replyTo={c.id} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

function CommentItem({
  c,
  postId,
  me,
  replyTo,
}: {
  c: CommentView;
  postId: string;
  me: { id: string; name: string; avatar: string | null; isAdmin: boolean };
  replyTo?: string;
}) {
  const [replying, setReplying] = useState(false);
  const [, start] = useTransition();
  return (
    <div className="flex gap-3">
      <Avatar user={{ id: c.user_id, name: c.user_name, avatar: c.user_avatar }} size={36} level={levelFor(c.user_points)} />
      <div className="min-w-0 flex-1">
        <div className="rounded-xl bg-[#f3f2ef] px-4 py-2.5">
          <div className="text-[14px]">
            <Link prefetch={false} href={`/members/${c.user_id}`} className="font-bold hover:underline">
              {c.user_name}
            </Link>
            <span className="ml-2 text-mute">{c.when}</span>
          </div>
          <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px] leading-snug">{c.body}</p>
        </div>
        <div className="mt-1 flex items-center gap-3 text-[13px] text-mute">
          <LikeButton kind="comment" id={c.id} count={c.likes} liked={!!c.liked} own={c.user_id === me.id} small />
          <button onClick={() => setReplying((r) => !r)} className="hover:text-ink">
            Responder
          </button>
          {(c.user_id === me.id || me.isAdmin) && (
            <button
              onClick={() =>
                confirm("¿Borrar este comentario?") &&
                start(async () => {
                  try {
                    await deleteComment(c.id);
                  } catch (e) {
                    alert((e as Error).message);
                  }
                })
              }
              className="hover:text-badge"
            >
              Borrar
            </button>
          )}
        </div>
        {replying && (
          <div className="mt-2">
            <CommentBox
              postId={postId}
              me={me}
              parentId={replyTo ?? c.id}
              placeholder={`Responder a ${c.user_name}…`}
              onDone={() => setReplying(false)}
              autoFocus
            />
          </div>
        )}
      </div>
    </div>
  );
}

function CommentBox({
  postId,
  me,
  parentId,
  placeholder,
  onDone,
  autoFocus,
}: {
  postId: string;
  me: { name: string; avatar: string | null };
  parentId?: string;
  placeholder: string;
  onDone?: () => void;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const ref = useRef<HTMLTextAreaElement>(null);
  function send() {
    const body = text.trim();
    if (!body) return;
    start(async () => {
      try {
        await addComment(postId, body, parentId);
        setText("");
        onDone?.();
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }
  return (
    <div className="flex items-start gap-3">
      <Avatar user={me} size={36} link={false} />
      <div className="flex-1">
        <textarea
          ref={ref}
          value={text}
          autoFocus={autoFocus}
          onChange={(e) => {
            setText(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = e.target.scrollHeight + "px";
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
          }}
          rows={1}
          placeholder={placeholder}
          className="w-full resize-none rounded-xl border border-line bg-white px-4 py-2.5 text-[15px] outline-none focus:border-ink-2"
        />
        {text.trim() && (
          <div className="mt-2 flex justify-end gap-2">
            <button onClick={() => (setText(""), onDone?.())} className="rounded-lg px-3 py-1.5 text-sm text-mute hover:bg-page">
              Cancelar
            </button>
            <button onClick={send} disabled={pending} className="rounded-full bg-ink text-white px-4 py-1.5 text-sm font-semibold hover:bg-ink/85 disabled:opacity-60">
              {pending ? "…" : "Comentar"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
