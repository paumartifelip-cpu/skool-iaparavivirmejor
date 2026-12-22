"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { openNotifications } from "@/lib/core/client-actions";
import { type NotificationItem } from "@/lib/community/social-actions";
import Avatar from "@/components/ui/Avatar";
import { BellIcon } from "@/components/ui/icons";
import { useBackClose } from "@/lib/core/use-back-close";

const TEXT: Record<NotificationItem["kind"], string> = {
  like_post: "te ha dado un Paúnto por tu publicación",
  like_comment: "te ha dado un Paúnto por tu comentario en",
  comment: "ha comentado en",
  reply: "ha respondido a tu comentario en",
};

function ago(sql: string) {
  const s = (Date.now() - new Date(sql.replace(" ", "T") + "Z").getTime()) / 1000;
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} d`;
}

export default function NotificationBell({ unread }: { unread: number }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [count, setCount] = useState(unread);
  const [prevUnread, setPrevUnread] = useState(unread);
  const ref = useRef<HTMLDivElement>(null);

  // Si el servidor trae un número nuevo (al navegar), lo mostramos.
  if (unread !== prevUnread) {
    setPrevUnread(unread);
    setCount(unread);
  }

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  // «Volver» del móvil cierra Avisos y te deja donde estabas (antes saltaba a la página anterior con Avisos abierto)
  const salir = useBackClose(open, () => setOpen(false));

  async function toggle() {
    if (open) return setOpen(false);
    setOpen(true);
    setFailed(false);
    try {
      setItems(await openNotifications());
      setCount(0);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button onClick={toggle} title="Notificaciones" aria-label="Avisos" aria-expanded={open} className="relative block max-sm:grid max-sm:h-11 max-sm:w-11 max-sm:place-items-center">
        <BellIcon className={`h-6 w-6 max-sm:h-[22px] max-sm:w-[22px] ${count > 0 ? "bell-ring" : ""}`} />
        {count > 0 && (
          <span className="badge-pop absolute -right-2 -top-1.5 max-sm:right-1 max-sm:top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-badge px-1 text-[11px] font-bold text-white">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>
      {open && (
        // Móvil: una pantalla entera (hasta la barra de abajo) con «‹» para volver, no una ventanita encima
        <div className="absolute right-0 top-10 z-30 w-[360px] max-w-[90vw] max-md:fixed max-md:inset-x-3 max-md:top-[70px] max-md:w-auto max-md:max-w-none rounded-xl border border-line bg-white text-ink shadow-lg max-sm:inset-x-0 max-sm:top-0 max-sm:bottom-[calc(env(safe-area-inset-bottom)+57px)] max-sm:flex max-sm:flex-col max-sm:rounded-none max-sm:border-0 max-sm:shadow-none">
          <div className="border-b border-line px-4 py-3 font-bold text-ink max-sm:flex max-sm:min-h-14 max-sm:items-center max-sm:gap-1 max-sm:border-black/[.06] max-sm:py-1 max-sm:pl-1 max-sm:pt-[env(safe-area-inset-top)] max-sm:text-[21px] max-sm:font-semibold">
            <button type="button" onClick={() => setOpen(false)} aria-label="Volver" className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-[34px] font-light leading-none active:bg-black/[.05] sm:hidden">
              <span className="-mt-1">‹</span>
            </button>
            <span className="max-sm:hidden">Notificaciones</span>
            <span className="sm:hidden">Avisos</span>
          </div>
          <div className="max-h-[420px] overflow-y-auto max-sm:max-h-none max-sm:flex-1 max-sm:overscroll-contain">
            {failed ? (
              <p className="p-6 text-center text-sm text-mute max-sm:text-[16px]">No se han podido cargar. Mira tu conexión y vuelve a abrirlos.</p>
            ) : items === null ? (
              <p className="p-6 text-center text-sm text-mute">Cargando…</p>
            ) : items.length === 0 ? (
              <p className="p-6 text-center text-sm text-mute max-sm:text-[16px]">Nada nuevo por aquí. Cuando alguien comente o te dé un Paúnto, lo verás aquí.</p>
            ) : (
              items.map((n) => (
                <Link
                  key={n.id}
                  prefetch={false} href={`/community/${n.post_id}${n.kind === "like_post" ? "" : "#comentarios"}`}
                  replace
                  onClick={() => {
                    salir();
                    setOpen(false);
                  }}
                  className={`flex gap-3 px-4 py-3 text-[14px] max-sm:py-3.5 max-sm:[font-size:16px] leading-snug text-ink hover:bg-page ${n.read ? "" : "bg-[#e8f1fc]"}`}
                >
                  <Avatar user={{ name: n.actor_name, avatar: n.actor_avatar }} size={36} link={false} />
                  <div className="min-w-0">
                    <b>{n.actor_name}</b> {TEXT[n.kind]} {n.post_title ? <b>«{n.post_title}»</b> : n.kind === "like_post" ? null : "tu publicación"}
                    <div className="mt-0.5 text-[12px] text-mute">{ago(n.created_at)}</div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
