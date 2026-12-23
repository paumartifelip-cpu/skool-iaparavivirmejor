"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import Avatar from "@/components/ui/Avatar";
import Modal, { modalFoot } from "@/components/ui/Modal";
import { useMobile } from "@/lib/core/use-mobile";
import { levelFor } from "@/lib/rewards/levels";
import { addComment, deleteComment } from "@/lib/core/client-actions";
import { shieldTaps } from "@/lib/core/tap-shield";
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

/** Comentarios que se ven de entrada en el móvil. */
const FIRST = 5;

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
  // En el móvil se escribe en una ventana aparte, que se abre con un botón siempre a la vista encima de la barra de abajo
  const mobile = useMobile();
  const [writing, setWriting] = useState(false);
  const [all, setAll] = useState(false); // móvil: de entrada, solo los primeros
  const last = useRef<HTMLDivElement>(null);
  // «Comentar», desde la lista de publicaciones, trae aquí con la ventana ya abierta
  useEffect(() => {
    if (window.location.hash !== "#comentar") return;
    const t = setTimeout(() => {
      if (!window.matchMedia("(max-width: 767px)").matches) return;
      setWriting(true);
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }, 0);
    return () => clearTimeout(t);
  }, []);
  // Al enviar, que se vea el comentario recién escrito
  const sent = useRef(false);
  useEffect(() => {
    if (!sent.current) return;
    sent.current = false;
    last.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [roots.length]);
  return (
    <section id="comentarios" className="space-y-5 max-sm:pb-14">
      <h2 className="text-[18px] font-bold sm:hidden">
        {comments.length === 0 ? "Aún no hay comentarios" : `${comments.length} ${comments.length === 1 ? "comentario" : "comentarios"}`}
      </h2>
      <div id="comentar" className="scroll-mt-24 max-sm:hidden">
        <CommentBox postId={postId} me={me} placeholder="Escribe un comentario…" />
      </div>
      <div className="!my-0 fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+57px)] z-20 border-t border-black/[.06] bg-white/95 px-4 py-2 sm:hidden">
        <button type="button" onClick={() => setWriting(true)} className="min-h-14 w-full rounded-full bg-[#0071e3] text-[18px] font-semibold text-white">
          Escribir un comentario
        </button>
      </div>
      {mobile && writing && (
        <CommentSheet
          postId={postId}
          title="Tu comentario"
          onClose={() => setWriting(false)}
          onSent={() => {
            sent.current = true;
            setAll(true);
          }}
        />
      )}
      {roots.map((c, i) => (
        <div key={c.id} className={i >= FIRST && !all ? "max-sm:hidden" : undefined} ref={c === roots[roots.length - 1] ? last : undefined}>
          <CommentItem c={c} postId={postId} me={me} />
          <div className="ml-12 mt-3 space-y-3 border-l-2 border-line pl-4 max-sm:ml-4 max-sm:pl-3">
            {replies(c.id).map((r) => (
              <CommentItem key={r.id} c={r} postId={postId} me={me} replyTo={c.id} />
            ))}
          </div>
        </div>
      ))}
      {roots.length > FIRST && !all && (
        <button type="button" onClick={() => setAll(true)} className="min-h-14 w-full rounded-full text-[17px] font-semibold ring-1 ring-line sm:hidden">
          Ver más comentarios
        </button>
      )}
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
  const mobile = useMobile();
  return (
    <div className="flex gap-3">
      <Avatar user={{ id: c.user_id, name: c.user_name, avatar: c.user_avatar }} size={36} level={levelFor(c.user_points)} />
      <div className="min-w-0 flex-1">
        <div className="rounded-xl bg-[#f3f2ef] px-4 py-2.5">
          <div className="text-[14px]">
            <Link prefetch={false} href={`/members/${c.user_id}`} className="font-bold [overflow-wrap:anywhere] hover:underline">
              {c.user_name}
            </Link>
            <span className="ml-2 text-mute">{c.when}</span>
          </div>
          <p className="mt-0.5 whitespace-pre-wrap [overflow-wrap:anywhere] text-[15px] leading-snug">{c.body}</p>
        </div>
        <div className="mt-1 flex items-center gap-3 text-[13px] text-mute max-sm:flex-wrap max-sm:gap-x-2 max-sm:gap-y-0">
          <LikeButton kind="comment" id={c.id} count={c.likes} liked={!!c.liked} own={c.user_id === me.id} small />
          <button onClick={() => setReplying((r) => !r)} className="hover:text-ink max-sm:min-h-12 max-sm:px-1 max-sm:font-semibold">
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
              className="hover:text-badge max-sm:min-h-12 max-sm:px-1"
            >
              Borrar
            </button>
          )}
        </div>
        {replying && mobile && <CommentSheet postId={postId} parentId={replyTo ?? c.id} title={`Responder a ${c.user_name.split(" ")[0]}`} onClose={() => setReplying(false)} />}
        {replying && !mobile && (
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

/** Borrador: si se cierra sin querer (tocar fuera, «volver», recargar la página), lo escrito sigue ahí al volver. */
function useDraft(postId: string, parentId?: string) {
  const key = `borrador:comentario:${postId}:${parentId ?? ""}`;
  const [text, setTextState] = useState("");
  // Se lee después de pintar: el servidor no sabe qué hay guardado en este navegador
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const saved = localStorage.getItem(key);
        if (saved) setTextState((now) => now || saved);
      } catch {}
    }, 0);
    return () => clearTimeout(t);
  }, [key]);
  const setText = (v: string) => {
    setTextState(v);
    try {
      if (v.trim()) localStorage.setItem(key, v);
      else localStorage.removeItem(key);
    } catch {}
  };
  return [text, setText] as const;
}

/** Móvil: la ventana para escribir, con «Enviar» siempre a la vista encima del teclado. */
function CommentSheet({ postId, parentId, title, onClose, onSent }: { postId: string; parentId?: string; title: string; onClose: () => void; onSent?: () => void }) {
  const [text, setText] = useDraft(postId, parentId);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function send() {
    const body = text.trim();
    if (!body) return;
    setError(null);
    start(async () => {
      try {
        onSent?.();
        await addComment(postId, body, parentId);
        setText("");
        // El segundo toque de un doble toque en «Enviar» no vuelve a abrir la ventana (el botón de debajo)
        shieldTaps();
        onClose();
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }
  return (
    <Modal title={title} onClose={onClose}>
      <textarea
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={5000}
        placeholder="Escribe aquí…"
        aria-label={title}
        className="block w-full resize-none rounded-2xl border border-line bg-white px-4 py-3 text-[17px] leading-snug outline-none focus:border-[#0071e3]"
      />
      {error && <p className="mt-2 text-[15px] text-badge">{error}</p>}
      <div className={`mt-3 ${modalFoot}`}>
        <button type="button" onClick={send} disabled={pending || !text.trim()} className="min-h-14 w-full rounded-full bg-[#0071e3] text-[18px] font-semibold text-white disabled:opacity-50">
          {pending ? "Enviando…" : "Enviar"}
        </button>
      </div>
    </Modal>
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
  const [text, setText] = useDraft(postId, parentId);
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
