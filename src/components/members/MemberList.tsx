"use client";

import { planDia, trialDaysLeft } from "@/lib/billing/trial";
import Link from "next/link";
import { useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import Avatar from "@/components/ui/Avatar";
import Modal, { btnGhost, btnPrimary, inputCls } from "@/components/ui/Modal";
import { addMember, memberLoginLink, removeMember, resetMemberPassword, setMemberAccess, setRole } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { findPeople, peopleIndex } from "@/lib/community/find-people";
import { whatsappLink } from "@/lib/community/whatsapp";
import { onForm } from "@/lib/core/on-form";
import { norm } from "@/lib/search/engine";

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
const TABS = [
  ["all", "Todos"],
  ["online", "En línea"],
  ["admin", "Admins"],
] as const;
const inTab = (m: MemberView, t: Tab) => t === "all" || (t === "admin" ? m.role === "admin" : m.online);

/** La letra de su grupo: sin tilde y sin contar emojis («Ángel» va en la A). Los que no empiezan por letra, en «#» al final. */
const letterOf = (m: MemberView) => {
  const c = norm(m.name)[0] ?? "";
  return /[a-z]/.test(c) ? c.toUpperCase() : "#";
};
const byName = (a: MemberView, b: MemberView) => norm(a.name).localeCompare(norm(b.name), "es") || a.name.localeCompare(b.name, "es");

/** Al abrir la web se pintan los primeros y, en cuanto el navegador está listo, el resto (con cientos pesaba mucho). */
const FIRST = 60;
const noop = () => () => {};
const useReady = () => useSyncExternalStore(noop, () => true, () => false);

/** Miembros por orden alfabético (Pau, 1-1-2027): fichas pequeñas por letra, las letras al lado para saltar y un buscador que perdona las faltas. */
export default function MemberList({ members, isAdmin, meId, switcher, trios = 0 }: { members: MemberView[]; isAdmin: boolean; meId: string; /** Los que esperan en el 3x2 */ trios?: number; switcher?: React.ReactNode }) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [adding, setAdding] = useState(false);
  const ready = useReady();
  const sorted = useMemo(() => [...members].sort(byName), [members]);
  const inside = useMemo(() => sorted.filter((m) => inTab(m, tab)), [sorted, tab]);
  const index = useMemo(() => peopleIndex(inside), [inside]);
  const searching = norm(q) !== "";
  const res = useMemo(() => findPeople(index, q), [index, q]);
  const count = (t: Tab) => members.filter((m) => inTab(m, t)).length;

  const groups = new Map<string, MemberView[]>();
  for (const m of [...inside].sort((a, b) => Number(letterOf(a) === "#") - Number(letterOf(b) === "#"))) {
    const k = letterOf(m);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(m);
  }
  const letters = [...groups.keys()];
  let left = ready ? Infinity : FIRST;

  const cards = (list: MemberView[]) => (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {list.map((m) => (
        <MemberCard key={m.id} m={m} isAdmin={isAdmin} isMe={m.id === meId} />
      ))}
    </ul>
  );
  const pill = "inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold";

  return (
    <>
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          {/* En el móvil el título sobra: ya lo dice la cabecera */}
          <div className="max-sm:sr-only">
            <p className="text-[24px] font-medium leading-tight text-[#6b7080]">Miembros</p>
            <h1 className="text-[36px] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#14161f] sm:text-[48px]">La comunidad</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
            {switcher}
            {isAdmin && (
              <>
                <Link href="/members/cupones" prefetch={false} className={`${pill} bg-[#fdf3cf] text-[#7a5200] hover:bg-[#fae9ad]`}>
                  Cupones
                </Link>
                <Link href="/members/3x2" prefetch={false} className={`${pill} bg-[#e7f6ec] text-[#155c2c] hover:bg-[#d5efdd]`}>
                  3x2{trios > 0 ? ` · ${trios} ${trios === 1 ? "espera" : "esperan"}` : ""}
                </Link>
                <Link href="/members/regalos" prefetch={false} className={`${pill} bg-[#e8effc] text-[#2853b0] hover:bg-[#d8e4fa]`}>
                  Regalos
                </Link>
                <Link href="/members/enlaces" prefetch={false} className={`${pill} bg-[#fff1e8] text-[#c2410c] hover:bg-[#ffe4d2]`}>
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg>
                  Enlaces
                </Link>
                <button type="button" onClick={() => setAdding(true)} className={`${pill} bg-ink text-white hover:opacity-90`}>
                  + Añadir miembro
                </button>
              </>
            )}
          </div>
        </div>

        <div className="relative">
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-5 top-1/2 h-6 w-6 -translate-y-1/2 text-mute" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQ("")}
            placeholder="Busca un nombre"
            aria-label="Busca un nombre"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            className="min-h-14 w-full rounded-full border border-line bg-white pl-14 pr-28 text-[18px] outline-none placeholder:text-mute focus:border-[#0071e3] focus:shadow-[0_0_0_4px_rgba(0,113,227,.15)] [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button type="button" onClick={() => setQ("")} className="absolute right-1 top-1/2 min-h-12 -translate-y-1/2 rounded-full px-4 text-[16px] font-semibold text-[#0060c7] hover:bg-page">
              Borrar
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 sm:gap-2" role="group" aria-label="A quién quieres ver">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => (setTab(k), sounds.pop())}
              aria-pressed={tab === k}
              className={`min-h-12 rounded-full px-3.5 text-[16px] font-semibold sm:px-5 ${tab === k ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-line hover:bg-page"}`}
            >
              {label} {count(k)}
            </button>
          ))}
        </div>

        <p className="sr-only" aria-live="polite">
          {searching ? (res.found.length ? `${res.found.length} ${res.found.length === 1 ? "encontrado" : "encontrados"}` : res.similar.length ? `${res.similar.length} ${res.similar.length === 1 ? "parecido" : "parecidos"}` : "Nadie") : ""}
        </p>

        {searching ? (
          <div className="space-y-4">
            {res.found.length > 0 && cards(res.found)}
            {res.similar.length > 0 && (
              <section>
                <h2 className="mb-2 px-1 text-[18px] font-bold">{res.found.length ? "También se parecen" : "¿Buscabas a alguien de aquí?"}</h2>
                {cards(res.similar)}
              </section>
            )}
            {!res.found.length && !res.similar.length && (
              <div className="rounded-[22px] bg-white p-8 text-center ring-1 ring-black/5">
                <p className="text-[17px]">{tab === "all" ? "No hay nadie con un nombre parecido." : `No hay nadie parecido en «${TABS.find(([k]) => k === tab)![1]}».`}</p>
                <button type="button" onClick={() => (tab === "all" ? setQ("") : setTab("all"))} className="mt-4 min-h-12 rounded-full bg-ink px-6 text-[16px] font-semibold text-white">
                  {tab === "all" ? "Ver a todos" : "Buscar en todos"}
                </button>
              </div>
            )}
          </div>
        ) : inside.length === 0 ? (
          <p className="rounded-[22px] bg-white p-8 text-center text-[17px] ring-1 ring-black/5">Ahora mismo no hay nadie aquí.</p>
        ) : (
          <div className="flex gap-2 sm:gap-3">
            <div className="min-w-0 flex-1 space-y-4">
              {letters.map((k) => {
                const list = groups.get(k)!.slice(0, Math.max(0, left));
                left -= list.length;
                return (
                  <section key={k} id={`letra-${k === "#" ? "otros" : k}`} aria-label={k === "#" ? "Otros" : `Letra ${k}`} className="scroll-mt-20">
                    <h2 className="mb-1.5 px-1 text-[20px] font-bold leading-tight">{k}</h2>
                    {cards(list)}
                  </section>
                );
              })}
            </div>
            {letters.length > 3 && <Rail letters={letters} />}
          </div>
        )}
      </div>
      {adding && <AddMember onClose={() => setAdding(false)} />}
    </>
  );
}

/** Las letras, al lado: se tocan, o se pasa el dedo por encima como en los contactos del móvil. */
function Rail({ letters }: { letters: string[] }) {
  const [on, setOn] = useState<string | null>(null);
  const last = useRef<string | null>(null);
  const go = (k: string | undefined) => {
    if (!k || k === last.current) return;
    last.current = k;
    setOn(k);
    document.getElementById(`letra-${k === "#" ? "otros" : k}`)?.scrollIntoView({ block: "start" });
  };
  const under = (e: React.PointerEvent) => go(document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-letra]")?.dataset.letra);
  const stop = () => {
    last.current = null;
    setOn(null);
  };
  return (
    <nav
      aria-label="Ir a una letra"
      onPointerDown={(e) => {
        if (e.pointerType !== "mouse") e.currentTarget.setPointerCapture(e.pointerId);
        under(e);
      }}
      onPointerMove={(e) => e.buttons > 0 && under(e)}
      onPointerUp={stop}
      onPointerCancel={stop}
      onPointerLeave={stop}
      className="sticky top-[72px] flex max-h-[calc(100dvh-156px)] w-11 shrink-0 touch-none select-none flex-col self-start rounded-full bg-white py-2 ring-1 ring-black/5 max-sm:-mr-2 md:max-h-[max(440px,calc(100dvh-340px))]"
    >
      {letters.map((k) => (
        <button
          key={k}
          type="button"
          data-letra={k}
          onClick={() => (go(k), stop())}
          aria-label={k === "#" ? "Otros" : `Letra ${k}`}
          className={`grid min-h-0 w-full shrink grow basis-9 place-items-center rounded-full p-0 text-[16px] font-bold leading-none ${on === k ? "bg-ink text-white" : "text-[#0060c7] hover:bg-page"}`}
        >
          {k}
        </button>
      ))}
    </nav>
  );
}

/** Una persona: cara, nombre, nivel y, si lo ha puesto, de dónde es. Al tocarla se abre su perfil. */
function MemberCard({ m, isAdmin, isMe }: { m: MemberView; isAdmin: boolean; isMe: boolean }) {
  const menu = isAdmin && !isMe;
  return (
    <li className="relative rounded-[18px] bg-white ring-1 ring-black/[.06] transition-colors hover:bg-[#eaf2fd]">
      <Link prefetch={false} href={`/members/${m.id}`} className={`flex h-full min-h-16 items-center gap-3 rounded-[18px] px-3 py-2 ${menu ? "pr-12 max-sm:pr-14" : ""}`}>
        <Avatar user={m} size={46} online={m.online} link={false} />
        <span className="min-w-0 flex-1">
          <b className="line-clamp-2 break-words text-[17px] font-semibold leading-snug">
            {m.name}
            {isMe && <span className="ml-1 font-normal text-mute">(tú)</span>}
          </b>
          <span className="block text-[16px] leading-snug text-mute">
            {m.levelName ?? `Nivel ${m.level}`}
            {m.role === "admin" && " · Admin"}
            {m.online ? <span className="font-medium text-[#15803d]"> · En línea</span> : m.location ? ` · ${m.location}` : ""}
          </span>
          {isAdmin && m.pay && m.role !== "admin" && <PayBadge pay={m.pay} />}
        </span>
      </Link>
      {menu && <MemberMenu m={m} />}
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
  if (pay.access !== "pago") return <span className="mt-1 inline-block rounded-full bg-[#34c759]/12 px-2.5 py-0.5 text-[12px] font-semibold text-[#1e7d3a]">Acceso libre</span>;
  const ok = pay.status === "active" || pay.status === "trialing" || pay.status === "past_due";
  if (!pay.status && pay.trial) {
    const d = trialDaysLeft(pay.trial);
    return (
      <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${d > 0 ? "bg-[#ff9f0a]/15 text-[#a35a00]" : "bg-[#ff3b30]/10 text-[#c62828]"}`}>
        {pay.skool ? (d > 0 ? `Plan de Skool · hasta el ${planDia(pay.trial)}` : "Plan de Skool terminado") : d > 0 ? `Prueba gratis · ${d === 1 ? "queda 1 día" : `quedan ${d} días`}` : "Prueba terminada · sin pagar"}
      </span>
    );
  }
  const plan = pay.plan === "anual" ? "Anual" : pay.plan === "mensual" ? "Mensual" : "Pago";
  const st = STATUS[pay.status ?? ""] ?? pay.status ?? "sin suscripción";
  return (
    <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${ok ? (pay.status === "past_due" ? "bg-[#ff9f0a]/15 text-[#a35a00]" : "bg-[#0a84ff]/10 text-[#0060c7]") : "bg-[#ff3b30]/10 text-[#c62828]"}`}>
      {plan}
      {st ? ` · ${st}` : ""}
    </span>
  );
}
