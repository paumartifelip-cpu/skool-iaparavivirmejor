"use client";

import { planDia, trialDaysLeft } from "@/lib/billing/trial";
import Link from "next/link";
import { useState, useTransition } from "react";
import Avatar from "@/components/ui/Avatar";
import Modal, { btnGhost, btnPrimary, inputCls } from "@/components/ui/Modal";
import { addMember, memberLoginLink, removeMember, resetMemberPassword, setMemberAccess, setRole } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { whatsappLink } from "@/lib/community/whatsapp";
import { onForm } from "@/lib/core/on-form";

export type MemberView = {
  id: string;
  name: string;
  email: string | null;
  /** Solo para el admin: cómo entra (libre o de pago, con su plan y estado en Stripe). */
  pay?: { access: string; status: string | null; plan: string | null; trial?: string | null; skool?: boolean } | null;
  role: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  level: number;
  levelName: string | null;
  frame: string | null;
  online: boolean;
  joined: string;
  seen: string | null;
};

type Tab = "all" | "admin" | "online";
/** Sin tildes ni mayúsculas: «angel» encuentra a «Ángel». */
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const inTab = (m: MemberView, t: Tab) => t === "all" || (t === "admin" ? m.role === "admin" : m.online);

/**
 * Miembros como la lista de amigos de una consola (en claro):
 * arriba el miembro elegido a lo grande; al pasar por cada ficha, cambia.
 */
export default function MemberList({ members, isAdmin, meId, switcher, trios = 0 }: { members: MemberView[]; isAdmin: boolean; meId: string; /** Los que esperan en el 3x2 */ trios?: number; switcher?: React.ReactNode }) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [adding, setAdding] = useState(false);
  // Solo móvil: cuántas filas se ven y si están abiertos los filtros
  const [rows, setRows] = useState(10);
  // Ordenador: también por tandas (con cientos de alumnos la página pesaba cientos de KB y tardaba en pintarse)
  const [tiles, setTiles] = useState(48);
  const [filters, setFilters] = useState(false);
  // Al entrar: alguien conectado que no seas tú (o el primero de la lista)
  const first = members.find((m) => m.online && m.id !== meId) ?? members.find((m) => m.id !== meId) ?? members[0];
  const [focusId, setFocusId] = useState<string | null>(null);
  const focus = members.find((m) => m.id === focusId) ?? first;
  const term = plain(q.trim());
  const shown = members.filter((m) => inTab(m, tab) && (!term || [m.name, m.location, m.bio, m.email].some((v) => v && plain(v).includes(term))));
  const online = members.filter((m) => m.online);
  const count = (t: Tab) => members.filter((m) => inTab(m, t)).length;

  const trioLink = (
    <Link href="/members/3x2" prefetch={false} className="inline-flex min-h-10 items-center rounded-full bg-[#e7f6ec] px-4 text-[15px] font-semibold text-[#155c2c] hover:bg-[#d5efdd]">
      3x2{trios > 0 ? ` · ${trios} ${trios === 1 ? "espera" : "esperan"}` : ""}
    </Link>
  );
  const couponLink = (
    <Link href="/members/cupones" prefetch={false} className="inline-flex min-h-10 items-center rounded-full bg-[#fdf3cf] px-4 text-[15px] font-semibold text-[#7a5200] hover:bg-[#fae9ad]">
      Cupones
    </Link>
  );

  function hover(m: MemberView) {
    if (m.id === focus?.id) return;
    setFocusId(m.id);
    sounds.pop();
  }

  return (
    <>
    {/* Móvil: buscar por el nombre y una lista sencilla */}
    <div className="space-y-3 sm:hidden">
      {switcher}
      {isAdmin && (
        <div className="flex flex-wrap justify-end gap-2">
          {couponLink}
          {trioLink}
          <Link href="/members/regalos" prefetch={false} className="inline-flex min-h-10 items-center rounded-full bg-[#e8effc] px-4 text-[15px] font-semibold text-[#2853b0] hover:bg-[#d8e4fa]">Regalos</Link>
          <Link href="/members/enlaces" prefetch={false} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#fff1e8] px-4 text-[15px] font-semibold text-[#c2410c] hover:bg-[#ffe4d2]">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg>
              Enlaces
            </Link>
        </div>
      )}
      <div className="flex gap-2">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Busca un nombre"
          aria-label="Busca un nombre"
          className="min-h-12 min-w-0 flex-1 rounded-full border border-line bg-white px-5 text-[17px] outline-none placeholder:text-mute focus:border-[#0071e3]"
        />
        <button type="button" onClick={() => setFilters((x) => !x)} aria-expanded={filters} aria-label="Filtrar" className={`grid min-h-12 w-12 shrink-0 place-items-center rounded-full border ${filters || tab !== "all" ? "border-[#0071e3] bg-[#e8f1fc] text-[#0060c7]" : "border-line bg-white text-ink-2"}`}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
            <path d="M4 7h16M7 12h10M10 17h4" />
          </svg>
        </button>
      </div>
      {filters && (
        <div className="grid gap-2">
          {(
            [
              ["all", "Todos"],
              ["online", "En línea ahora"],
              ["admin", "Administradores"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" onClick={() => (setTab(k), setFilters(false))} aria-pressed={tab === k} className={`min-h-12 rounded-full px-5 text-left text-[16px] font-semibold ${tab === k ? "bg-[#0071e3] text-white" : "bg-white text-ink ring-1 ring-line"}`}>
              {label} ({count(k)})
            </button>
          ))}
        </div>
      )}
      {shown.length === 0 ? (
        <p className="rounded-[22px] bg-white p-8 text-center text-[16px] text-mute ring-1 ring-black/5">No hay nadie con ese nombre.</p>
      ) : (
        <ul className="rounded-[22px] bg-white ring-1 ring-black/5">
          {shown.slice(0, rows).map((m) => (
            <MemberRow key={m.id} m={m} isAdmin={isAdmin} isMe={m.id === meId} />
          ))}
        </ul>
      )}
      {shown.length > rows && (
        <button type="button" onClick={() => setRows((n) => n + 20)} className="min-h-12 w-full rounded-full bg-white [font-size:16px] font-medium ring-1 ring-line">
          Ver más personas
        </button>
      )}
      {isAdmin && (
        <button type="button" onClick={() => setAdding(true)} className="min-h-12 w-full rounded-full bg-ink [font-size:16px] font-semibold text-white">
          + Añadir miembro
        </button>
      )}
    </div>
    <div className="game-light space-y-9 max-sm:hidden">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[24px] font-medium leading-tight text-[#6b7080]">Miembros</p>
          <h1 className="text-[36px] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#14161f] sm:text-[48px]">La comunidad</h1>
          <p className="mt-1 text-[15px] text-mute">
            {members.length} {members.length === 1 ? "persona" : "personas"} · <span className="text-[#16a34a]">{online.length} en línea ahora</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {switcher}
          {isAdmin && couponLink}
          {isAdmin && trioLink}
          {isAdmin && <Link href="/members/regalos" prefetch={false} className="inline-flex min-h-10 items-center rounded-full bg-[#e8effc] px-4 text-[15px] font-semibold text-[#2853b0] hover:bg-[#d8e4fa]">Regalos</Link>}
          {isAdmin && (
            <Link href="/members/enlaces" prefetch={false} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#fff1e8] px-4 text-[15px] font-semibold text-[#c2410c] hover:bg-[#ffe4d2]">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg>
              Enlaces
            </Link>
          )}
          {isAdmin && (
            <button onClick={() => setAdding(true)} className="rounded-full bg-ink px-5 py-2.5 text-[15px] font-semibold text-white hover:opacity-90">
              + Añadir miembro
            </button>
          )}
        </div>
      </div>

      {focus && <Showcase m={focus} isMe={focus.id === meId} isAdmin={isAdmin} />}

      {/* En línea ahora, como los amigos conectados de la consola */}
      {online.length > 0 && (
        <section>
          <h2 className="text-[22px] font-bold tracking-[-0.01em]">
            <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#22c55e] align-middle shadow-[0_0_10px_#22c55e]" />
            En línea ahora
          </h2>
          <div className="-mx-4 mt-3 overflow-x-auto px-4 pb-3 pt-3 [scrollbar-width:none]">
            <div className="flex w-max gap-6">
              {online.map((m) => (
                <Link key={m.id} prefetch={false} href={`/members/${m.id}`} onMouseEnter={() => hover(m)} onFocus={() => hover(m)} className="group w-[84px] text-center">
                  <span data-on={m.id === focus?.id} className="game-tile inline-block rounded-full">
                    <Avatar user={m} size={76} online link={false} />
                  </span>
                  <span className="mt-2 block truncate text-[13px] font-semibold">{m.id === meId ? "Tú" : m.name.split(" ")[0]}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Pestañas y buscador */}
      <div>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-black/10">
          {(
            [
              ["all", "Todos"],
              ["admin", "Admins"],
              ["online", "En línea"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => (setTab(k), sounds.pop())}
              className={`relative shrink-0 pb-3 text-[16px] font-semibold transition ${tab === k ? "text-ink" : "text-mute hover:text-ink"}`}
            >
              {label} <span className="text-[13px] text-mute">{count(k)}</span>
              {tab === k && <span className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-[#0a84ff] shadow-[0_0_12px_rgba(10,132,255,.6)]" />}
            </button>
          ))}
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar miembros…"
            className="mb-2 ml-auto w-full rounded-full border-0 bg-black/[.05] px-4 py-2.5 text-[15px] outline-none transition placeholder:text-mute focus:bg-white focus:shadow-[0_0_0_4px_rgba(0,113,227,.15)] focus:ring-1 focus:ring-accent/40 sm:w-64"
          />
        </div>

        {shown.length === 0 ? (
          <p className="mt-8 rounded-[22px] bg-white p-10 text-center text-mute ring-1 ring-black/5">No hay nadie con esa búsqueda.</p>
        ) : (
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {shown.slice(0, tiles).map((m) => (
              <MemberTile key={m.id} m={m} on={m.id === focus?.id} isAdmin={isAdmin} isMe={m.id === meId} onHover={() => hover(m)} />
            ))}
          </ul>
        )}
        {shown.length > tiles && (
          <button type="button" onClick={() => setTiles((n) => n + 48)} className="mx-auto mt-6 block min-h-12 rounded-full bg-white px-8 text-[16px] font-medium ring-1 ring-line">
            Ver más personas
          </button>
        )}
      </div>
    </div>
    {adding && <AddMember onClose={() => setAdding(false)} />}
    </>
  );
}

/** El miembro elegido a lo grande, como el perfil de un amigo en la consola. */
function Showcase({ m, isMe, isAdmin }: { m: MemberView; isMe: boolean; isAdmin: boolean }) {
  return (
    <section className="relative min-h-[340px] overflow-hidden rounded-[32px] bg-white shadow-[0_20px_60px_-30px_rgba(0,40,120,.35)] ring-1 ring-black/5">
      {m.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={m.id} src={m.avatar} alt="" className="album-bg absolute inset-0 h-full w-full scale-125 object-cover" style={{ filter: "blur(50px) saturate(1.5)" }} />
      ) : (
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_78%_40%,#cfe3ff,#eef4ff_55%,#ffffff)]" />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,.96)_0%,rgba(255,255,255,.85)_50%,rgba(255,255,255,.5)_100%)]" />
      <div className="relative grid min-h-[340px] grid-cols-1 items-center gap-8 break-words p-8 max-sm:p-6 sm:p-12 md:grid-cols-[1fr_auto]">
        <div key={m.id} className="cr-rise min-w-0">
          <p className={`text-[13px] font-semibold uppercase tracking-[.22em] ${m.online ? "text-[#16a34a]" : "text-mute"}`}>
            {m.online ? "● En línea ahora" : m.seen ? `Activo ${m.seen}` : "Miembro"}
          </p>
          <h2 className="mt-3 flex flex-wrap items-center gap-3 text-[36px] font-bold leading-[1.04] tracking-[-0.035em] sm:text-[48px]">
            {m.name}
            {isMe && <span className="rounded-full bg-black/[.06] px-3 py-1 text-[14px] font-semibold tracking-normal text-mute">tú</span>}
          </h2>
          <div className="mt-4 flex flex-wrap gap-2 text-[14px]">
            <span className="rounded-full bg-[#0a84ff] px-3 py-1 font-semibold text-white">
              {m.levelName ?? m.level}
            </span>
            {m.role === "admin" && <span className="rounded-full bg-[#0a84ff]/10 px-3 py-1 font-semibold text-[#0060c7]">Admin</span>}
            {m.location && <span className="rounded-full bg-black/[.05] px-3 py-1">{m.location}</span>}
            <span className="rounded-full bg-black/[.05] px-3 py-1">Se unió el {m.joined}</span>
            {isAdmin && m.email && <span className="rounded-full bg-black/[.05] px-3 py-1 text-mute">{m.email}</span>}
          </div>
          {m.bio ? (
            <p className="mt-4 line-clamp-3 max-w-[560px] text-[17px] leading-relaxed text-ink/75">{m.bio}</p>
          ) : (
            <p className="mt-4 text-[16px] text-mute">{isMe ? "Aún no has escrito nada sobre ti." : "Aún no ha escrito nada sobre sí."}</p>
          )}
          <div className="mt-7 flex flex-wrap gap-3">
            <Link prefetch={false} href={`/members/${m.id}`} className="rounded-full bg-ink px-7 py-3 text-[17px] font-semibold text-white transition hover:scale-[1.03]">
              Ver perfil ›
            </Link>
            {isMe && (
              <Link href="/perfil" className="rounded-full bg-white/80 px-6 py-3 text-[16px] font-semibold ring-1 ring-black/10 hover:bg-white">
                Editar mi perfil
              </Link>
            )}
          </div>
        </div>
        <div key={`a${m.id}`} className="cr-rise hidden justify-self-center md:block">
          <span className="block rounded-full shadow-[0_30px_70px_-20px_rgba(0,40,120,.5)]">
            <Avatar user={m} size={220} level={m.level} link={false} />
          </span>
        </div>
      </div>
    </section>
  );
}

function MemberTile({ m, on, isAdmin, isMe, onHover }: { m: MemberView; on: boolean; isAdmin: boolean; isMe: boolean; onHover: () => void }) {
  return (
    <li onMouseEnter={onHover} data-on={on} className="game-tile relative rounded-[22px] bg-white shadow-[0_1px_3px_rgba(0,0,0,.06)] ring-1 ring-black/5">
      <Link prefetch={false} href={`/members/${m.id}`} onFocus={onHover} className="block px-4 pb-5 pt-6 text-center">
        <span className="inline-block">
          <Avatar user={m} size={88} level={m.level} online={m.online} link={false} />
        </span>
        <b className="mt-3 block truncate text-[16px]">
          {m.name}
          {isMe && <span className="ml-1 text-[13px] font-normal text-mute">(tú)</span>}
        </b>
        <span className="block truncate text-[13px] text-mute">
          {m.role === "admin" ? "Admin · " : ""}
          {m.levelName ?? `Nivel ${m.level}`}
        </span>
        <span className="mt-1 block truncate text-[12px] text-mute">
          {m.online ? <span className="text-[#16a34a]">● En línea</span> : m.location ? m.location : m.seen ? `Activo ${m.seen}` : `Desde el ${m.joined}`}
        </span>
        {isAdmin && m.pay && m.role !== "admin" && <PayBadge pay={m.pay} />}
      </Link>
      {isAdmin && !isMe && <MemberMenu m={m} />}
    </li>
  );
}

/** «⋯» del administrador: acceso, enlace para entrar, contraseña y eliminar. */
function MemberMenu({ m }: { m: MemberView }) {
  const [menu, setMenu] = useState(false);
  const [newPass, setNewPass] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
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
    <>
      <div className="absolute right-2 top-2">
          <button onClick={() => setMenu((x) => !x)} className="grid h-9 w-9 max-sm:h-12 max-sm:w-12 place-items-center rounded-full text-xl text-mute hover:bg-page" aria-label="Opciones">
            ⋯
          </button>
          {menu && (
            <div className="absolute right-0 top-10 max-sm:top-12 z-20 w-52 max-sm:w-64 rounded-xl border border-line bg-white py-2 text-left shadow-lg" onMouseLeave={() => setMenu(false)}>
              {m.role === "admin" && (
                <button className="block w-full px-4 py-2 max-sm:min-h-12 text-left text-[15px] hover:bg-page" onClick={() => (setMenu(false), run(() => setRole(m.id, "member")))}>
                  Quitar de admin
                </button>
              )}
              {m.role !== "admin" && m.pay && (
                <button
                  className="block w-full px-4 py-2 max-sm:min-h-12 text-left text-[15px] hover:bg-page"
                  onClick={() => {
                    setMenu(false);
                    const toFree = m.pay!.access === "pago";
                    if (confirm(toFree ? `¿Dar acceso libre a ${m.name}? Entrará siempre, pague o no.` : `¿Quitar el acceso libre a ${m.name}? Solo entrará mientras tenga la suscripción pagada.`))
                      run(() => setMemberAccess(m.id, toFree ? "libre" : "pago"));
                  }}
                >
                  {m.pay.access === "pago" ? "Dar acceso libre" : "Quitar acceso libre"}
                </button>
              )}
              {m.role !== "admin" && (
                <button
                  className="block w-full px-4 py-2 max-sm:min-h-12 text-left text-[15px] hover:bg-page"
                  onClick={() => (setMenu(false), run(async () => setLink(await memberLoginLink(m.id))))}
                >
                  Enlace para entrar
                </button>
              )}
              {m.role !== "admin" && (
                <button
                  className="block w-full px-4 py-2 max-sm:min-h-12 text-left text-[15px] hover:bg-page"
                  onClick={() => {
                    setMenu(false);
                    if (confirm(`¿Poner una contraseña nueva a ${m.name}? La de ahora dejará de servir.`)) run(async () => setNewPass(await resetMemberPassword(m.id)));
                  }}
                >
                  Nueva contraseña
                </button>
              )}
              <button
                className="block w-full px-4 py-2 max-sm:min-h-12 text-left text-[15px] text-badge hover:bg-page"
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
      {newPass && <NewPassword name={m.name} email={m.email ?? ""} pass={newPass} onClose={() => setNewPass(null)} />}
      {link && <LoginLink name={m.name} token={link} onClose={() => setLink(null)} />}
    </>
  );
}

/** Móvil: una fila por persona (foto, nombre, nivel y flecha). */
function MemberRow({ m, isAdmin, isMe }: { m: MemberView; isAdmin: boolean; isMe: boolean }) {
  return (
    <li className="relative border-b border-line last:border-b-0">
      <Link prefetch={false} href={`/members/${m.id}`} className={`flex min-h-[76px] items-center gap-3.5 px-4 py-2.5 ${isAdmin && !isMe ? "pr-16" : ""}`}>
        <Avatar user={m} size={52} online={m.online} link={false} />
        <span className="min-w-0 flex-1">
          <b className="block break-words text-[17px] font-semibold leading-snug">
            {m.name}
            {isMe && <span className="ml-1 font-normal text-mute">(tú)</span>}
          </b>
          <span className="block text-[14px] leading-snug text-mute">
            {m.levelName ?? `Nivel ${m.level}`}
            {m.role === "admin" && " · Admin"}
            {m.online && <span className="font-medium text-[#15803d]"> · En línea</span>}
          </span>
          {isAdmin && m.pay && m.role !== "admin" && <PayBadge pay={m.pay} />}
        </span>
        {!(isAdmin && !isMe) && (
          <span aria-hidden className="text-[26px] leading-none text-mute">
            ›
          </span>
        )}
      </Link>
      {isAdmin && !isMe && <MemberMenu m={m} />}
    </li>
  );
}

/** El enlace para entrar de un miembro (sin contraseña): se ve una sola vez, para mandárselo por WhatsApp. */
function LoginLink({ name, token, onClose }: { name: string; token: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined" ? `${window.location.origin}/acceso/${token}` : `/acceso/${token}`;
  const first = name.trim().split(/\s+/)[0] || name;
  const text = `Hola ${first}, toca este enlace para entrar (sin contraseña):\n${url}\nSolo sirve una vez y dura 48 horas.`;
  return (
    <Modal title={`Enlace para entrar · ${name}`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-[15px]">
          Mándaselo por WhatsApp: con un toque está dentro, sin escribir email ni contraseña. Después puede ponerse una contraseña nueva si quiere.
          Si le haces otro, este deja de valer.
        </p>
        <pre className="whitespace-pre-wrap break-all rounded-lg bg-page p-4 text-sm">{text}</pre>
        <div className="flex flex-wrap justify-end gap-2">
          <button className={btnGhost} onClick={() => (navigator.clipboard.writeText(text), setCopied(true))}>
            {copied ? "Copiado ✓" : "Copiar"}
          </button>
          <a className={btnGhost} href={whatsappLink(text)} target="_blank" rel="noreferrer">
            Enviar por WhatsApp
          </a>
          <button className={btnPrimary} onClick={onClose}>
            Hecho
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** La contraseña nueva de un miembro: se ve una sola vez, para enviársela. */
function NewPassword({ name, email, pass, onClose }: { name: string; email: string; pass: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const loginUrl = typeof window !== "undefined" ? `${window.location.origin}/login` : "/login";
  const text = `Entra en ${loginUrl}\nEmail: ${email}\nContraseña: ${pass}\n(Puedes cambiarla en Ajustes.)`;
  return (
    <Modal title={`Contraseña nueva de ${name}`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-[15px]">Envíale estos datos (la contraseña solo se ve ahora; se han cerrado sus sesiones abiertas):</p>
        <pre className="whitespace-pre-wrap rounded-lg bg-page p-4 text-sm">{text}</pre>
        <div className="flex justify-end gap-2">
          <button className={btnGhost} onClick={() => (navigator.clipboard.writeText(text), setCopied(true))}>
            {copied ? "Copiado ✓" : "Copiar"}
          </button>
          <button className={btnPrimary} onClick={onClose}>
            Hecho
          </button>
        </div>
      </div>
    </Modal>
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
                void navigator.clipboard.writeText(`Entra en ${loginUrl}\nEmail: ${done.email}\nContraseña: ${done.pass}`);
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
          onSubmit={onForm((f) =>
            start(async () => {
              setError(null);
              try {
                const email = String(f.get("email"));
                const pass = await addMember(String(f.get("name")), email);
                setDone({ email: email.trim().toLowerCase(), pass });
              } catch (e) {
                setError((e as Error).message);
              }
            }),
          )}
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

const STATUS: Record<string, string> = { active: "", trialing: "prueba", past_due: "cobro fallido", canceled: "cancelada", unpaid: "sin pagar", incomplete: "pago a medias", incomplete_expired: "pago caducado", paused: "en pausa" };

/** Solo para el admin: quién paga, con qué plan, y a quién se le ha cortado. */
function PayBadge({ pay }: { pay: { access: string; status: string | null; plan: string | null; trial?: string | null; skool?: boolean } }) {
  if (pay.access !== "pago") return <span className="mt-2 inline-block rounded-full bg-[#34c759]/12 px-2.5 py-0.5 text-[12px] font-semibold text-[#1e7d3a]">Acceso libre</span>;
  const ok = pay.status === "active" || pay.status === "trialing" || pay.status === "past_due";
  if (!pay.status && pay.trial) {
    const d = trialDaysLeft(pay.trial);
    return (
      <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${d > 0 ? "bg-[#ff9f0a]/15 text-[#a35a00]" : "bg-[#ff3b30]/10 text-[#c62828]"}`}>
        {pay.skool ? (d > 0 ? `Plan de Skool · hasta el ${planDia(pay.trial)}` : "Plan de Skool terminado") : d > 0 ? `Prueba gratis · ${d === 1 ? "queda 1 día" : `quedan ${d} días`}` : "Prueba terminada · sin pagar"}
      </span>
    );
  }
  const plan = pay.plan === "anual" ? "Anual" : pay.plan === "mensual" ? "Mensual" : "Pago";
  const st = STATUS[pay.status ?? ""] ?? pay.status ?? "sin suscripción";
  return (
    <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${ok ? (pay.status === "past_due" ? "bg-[#ff9f0a]/15 text-[#a35a00]" : "bg-[#0a84ff]/10 text-[#0060c7]") : "bg-[#ff3b30]/10 text-[#c62828]"}`}>
      {plan}
      {st ? ` · ${st}` : ""}
    </span>
  );
}
