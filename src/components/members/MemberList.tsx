"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import Avatar from "@/components/Avatar";
import Modal, { btnGhost, btnPrimary, inputCls } from "@/components/Modal";
import { addMember, removeMember, setRole } from "@/lib/client-actions";

export type MemberView = {
  id: string;
  name: string;
  email: string | null;
  role: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  level: number;
  online: boolean;
  joined: string;
  seen: string | null;
};

export default function MemberList({ members, isAdmin, meId }: { members: MemberView[]; isAdmin: boolean; meId: string }) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"all" | "admin" | "online">("all");
  const [adding, setAdding] = useState(false);
  const term = q.trim().toLowerCase();
  const shown = members.filter(
    (m) =>
      (tab === "all" || (tab === "admin" ? m.role === "admin" : m.online)) &&
      (!term || [m.name, m.location, m.bio, m.email].some((v) => v?.toLowerCase().includes(term)))
  );
  const count = (t: typeof tab) => members.filter((m) => t === "all" || (t === "admin" ? m.role === "admin" : m.online)).length;

  return (
    <div className="rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-4">
        {(
          [
            ["all", "Miembros"],
            ["admin", "Admins"],
            ["online", "En línea"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-full px-4 py-2 text-[15px] ${tab === k ? "bg-[#202124] text-white" : "bg-[#ececf0] text-ink-2 hover:bg-[#e3e3e8]"}`}
          >
            {label} {count(k)}
          </button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar miembros…" className="ml-auto w-full rounded-full border-0 bg-black/[.05] px-4 py-2.5 text-[15px] outline-none transition placeholder:text-mute focus:bg-white focus:shadow-[0_0_0_4px_rgba(0,113,227,.15)] focus:ring-1 focus:ring-accent/40 sm:w-64" />
        {isAdmin && (
          <button onClick={() => setAdding(true)} className="rounded-full bg-ink text-white px-4 py-2.5 text-sm font-semibold hover:bg-ink/85">
            + Añadir miembro
          </button>
        )}
      </div>
      <ul className="divide-y divide-line">
        {shown.map((m) => (
          <MemberRow key={m.id} m={m} isAdmin={isAdmin} isMe={m.id === meId} />
        ))}
        {shown.length === 0 && <li className="p-8 text-center text-mute">No hay nadie con esa búsqueda.</li>}
      </ul>
      {adding && <AddMember onClose={() => setAdding(false)} />}
    </div>
  );
}

function MemberRow({ m, isAdmin, isMe }: { m: MemberView; isAdmin: boolean; isMe: boolean }) {
  const [menu, setMenu] = useState(false);
  const [, start] = useTransition();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      try {
        await fn();
      } catch (e) {
        alert((e as Error).message);
      }
    });
  return (
    <li className="flex items-start gap-4 p-4">
      <Avatar user={m} size={56} level={m.level} online={m.online} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/members/${m.id}`} className="text-[17px] font-bold hover:underline">
            {m.name}
          </Link>
          {m.role === "admin" && <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">Admin</span>}
          {isMe && <span className="text-xs text-mute">(tú)</span>}
        </div>
        {m.bio && <p className="mt-0.5 line-clamp-2 text-[15px] text-ink-2">{m.bio}</p>}
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-mute">
          {m.online ? <span className="text-[#16a34a]">● En línea</span> : m.seen && <span>Activo {m.seen}</span>}
          <span>Se unió el {m.joined}</span>
          {m.location && <span>📍 {m.location}</span>}
          {isAdmin && m.email && <span>{m.email}</span>}
        </div>
      </div>
      {isAdmin && !isMe && (
        <div className="relative">
          <button onClick={() => setMenu((x) => !x)} className="grid h-9 w-9 place-items-center rounded-full text-xl text-mute hover:bg-page" aria-label="Opciones">
            ⋯
          </button>
          {menu && (
            <div className="absolute right-0 top-10 z-20 w-52 rounded-xl border border-line bg-white py-2 shadow-lg" onMouseLeave={() => setMenu(false)}>
              <button
                className="block w-full px-4 py-2 text-left text-[15px] hover:bg-page"
                onClick={() => (setMenu(false), run(() => setRole(m.id, m.role === "admin" ? "member" : "admin")))}
              >
                {m.role === "admin" ? "Quitar de admin" : "Hacer admin"}
              </button>
              <button
                className="block w-full px-4 py-2 text-left text-[15px] text-badge hover:bg-page"
                onClick={() => {
                  setMenu(false);
                  if (confirm(`¿Eliminar a ${m.name} de la comunidad? Se borrarán sus publicaciones y su progreso.`)) run(() => removeMember(m.id));
                }}
              >
                Eliminar de la comunidad
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function AddMember({ onClose }: { onClose: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ email: string; pass: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const loginUrl = typeof window !== "undefined" ? `${window.location.origin}/login` : "/login";
  return (
    <Modal title="Añadir miembro" onClose={onClose}>
      {done ? (
        <div className="space-y-4">
          <p className="text-[15px]">
            Listo. Envíale estos datos para que entre (la contraseña solo se muestra ahora; podrá cambiarla en «Mi perfil»):
          </p>
          <pre className="whitespace-pre-wrap rounded-lg bg-page p-4 text-sm">{`Entra en ${loginUrl}\nEmail: ${done.email}\nContraseña: ${done.pass}`}</pre>
          <div className="flex justify-end gap-2">
            <button
              className={btnGhost}
              onClick={() => {
                navigator.clipboard.writeText(`Entra en ${loginUrl}\nEmail: ${done.email}\nContraseña: ${done.pass}`);
                setCopied(true);
              }}
            >
              {copied ? "Copiado ✓" : "Copiar"}
            </button>
            <button className={btnPrimary} onClick={onClose}>
              Hecho
            </button>
          </div>
        </div>
      ) : (
        <form
          action={(f) =>
            start(async () => {
              setError(null);
              try {
                const email = String(f.get("email"));
                const pass = await addMember(String(f.get("name")), email);
                setDone({ email: email.trim().toLowerCase(), pass });
              } catch (e) {
                setError((e as Error).message);
              }
            })
          }
          className="space-y-3"
        >
          <input name="name" required placeholder="Nombre" className={inputCls} autoFocus />
          <input name="email" type="email" required placeholder="Email" className={inputCls} />
          {error && <p className="text-sm text-badge">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={btnGhost}>
              Cancelar
            </button>
            <button disabled={pending} className={btnPrimary}>
              Crear acceso
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
