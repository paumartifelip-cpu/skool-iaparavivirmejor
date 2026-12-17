"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { changeInvite, emailInvite } from "@/lib/auth/invite-actions";
import { isActionFailure } from "@/lib/core/errors";
import { whatsappLink } from "@/lib/community/whatsapp";

const noop = () => () => {};
const when = (sql: string) => new Date(sql.replace(" ", "T") + (/[zZ+]/.test(sql) ? "" : "Z")).toLocaleDateString("es-ES", { day: "numeric", month: "short" });

/** Icono de línea fina, del mismo trazo que los de la barra. */
function Ico({ children, className = "h-5 w-5" }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}
const LINK = (
  <>
    <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
    <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
  </>
);
const COPY = (
  <>
    <rect x="9" y="9" width="12" height="12" rx="3" />
    <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" />
  </>
);
const CHECK = <path d="m5 12.5 4.5 4.5L19 7.5" />;
const SHARE = (
  <>
    <path d="M12 3v12" />
    <path d="m7.5 7.5 4.5-4.5 4.5 4.5" />
    <path d="M6 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1" />
  </>
);
const CHAT = <path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4A8 8 0 1 1 20 11.5Z" />;
const MAIL = (
  <>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="m4 7 8 6 8-6" />
  </>
);

const PRIMARY = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#ff6a1a] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#f25c0c] active:bg-[#e2530a] disabled:opacity-50";
const SECOND = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#f2f2f6] px-4 text-[15px] font-semibold text-ink transition-colors hover:bg-[#e8e8ee] active:bg-[#dedee6] disabled:opacity-50";
const QUIET = "inline-flex min-h-11 items-center rounded-full px-3 text-[15px] font-semibold transition-colors hover:bg-[#f2f2f6]";

/** Solo para Pau: el enlace de invitación que se pasa por WhatsApp. Quien lo abre se crea la cuenta y entra sin esperar. */
/** Cada enlace: el gratis para siempre (alumnos de la antigua Skool) y las dos pruebas gratis (Pau, 17-12-2026). */
const KIND = {
  libre: { title: "Enlace gratis para siempre", off: "Enlace gratis para siempre apagado", desc: "Para los alumnos de la antigua Skool: se crea la cuenta y entra gratis, sin que tengas que aceptarle.", msg: "¡Hola! Ya tienes tu sitio en la nueva escuela IA para Vivir Mejor.\nToca el enlace, crea tu cuenta y entra:" },
  "7": { title: "Prueba gratis de 7 días", off: "Prueba de 7 días apagada", desc: "Entra gratis 7 días y ve cuántos le quedan. Después, para seguir, la escuela le pide hacerse miembro (sin tarjeta al empezar).", msg: "¡Hola! Te invito a probar gratis 7 días la escuela IA para Vivir Mejor.\nToca el enlace, crea tu cuenta y entra (no hace falta tarjeta):" },
  "30": { title: "Prueba gratis de 1 mes", off: "Prueba de 1 mes apagada", desc: "Entra gratis 1 mes y ve cuántos días le quedan. Después, para seguir, la escuela le pide hacerse miembro (sin tarjeta al empezar).", msg: "¡Hola! Te invito a probar gratis 1 mes la escuela IA para Vivir Mejor.\nToca el enlace, crea tu cuenta y entra (no hace falta tarjeta):" },
} as const;

export default function InviteLink({ code: initial, joins, kind = "libre" }: { code: string; joins: { id: string; name: string; at: string }[]; kind?: keyof typeof KIND }) {
  const K = KIND[kind];
  const [code, setCode] = useState(initial);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<"cambiar" | "apagar" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // Invitar por correo: la casilla del email se abre al pulsar «Correo»
  const [mailOpen, setMailOpen] = useState(false);
  const [to, setTo] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [mailError, setMailError] = useState<string | null>(null);
  const [sending, startSend] = useTransition();

  function sendMail(e: React.FormEvent) {
    e.preventDefault();
    setMailError(null);
    setSentTo(null);
    startSend(async () => {
      const r = await emailInvite(to, kind);
      if (isActionFailure(r)) setMailError(r.actionError);
      else {
        setSentTo(r);
        setTo("");
      }
    });
  }
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const url = code ? `${origin}/invitacion/${code}` : "";
  const message = `${K.msg}\n${url}`;

  function change(on: boolean) {
    setError(null);
    start(async () => {
      const r = await changeInvite(on, kind);
      if (isActionFailure(r)) setError(r.actionError);
      else {
        setCode(r);
        setCopied(false);
        setConfirm(null);
      }
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* sin permiso para copiar: el enlace sigue a la vista para copiarlo a mano */
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "IA para Vivir Mejor", text: message.replace(`\n${url}`, ""), url });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    await copy();
  }

  return (
    <section aria-labelledby={`invita-titulo-${kind}`} className="mb-4 rounded-[22px] bg-white p-5 max-sm:mb-3 max-sm:p-4">
      <div className="flex items-start gap-4">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${code ? "bg-[#fff1e8] text-[#c2410c]" : "bg-[#f2f2f6] text-mute"}`}>
          <Ico className="h-5 w-5">{LINK}</Ico>
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`invita-titulo-${kind}`} className="text-[17px] font-semibold leading-tight tracking-[-0.01em] text-ink">
            {code ? K.title : K.off}
          </h2>
          <p className="mt-1 text-[14px] leading-snug text-ink-2">
            {code
              ? K.desc
              : kind === "libre"
                ? "Ahora solo se entra pidiendo plaza y con tu permiso."
                : "Nadie puede empezar la prueba con este enlace."}
          </p>
        </div>
      </div>

      {code ? (
        <div className="mt-4 flex flex-col gap-2.5">
          <div className="flex min-h-11 min-w-0 flex-1 items-center rounded-full bg-[#f2f2f6] px-4">
            <span className="sr-only">Tu enlace: </span>
            <span className="min-w-0 truncate text-[15px] text-ink-2 select-all">{url.replace(/^https?:\/\//, "") || "…"}</span>
          </div>
          <div className="grid grid-cols-3 gap-2.5 sm:flex sm:flex-wrap">
            <button type="button" onClick={copy} aria-live="polite" className={`${PRIMARY} col-span-3 sm:min-w-[10rem]`}>
              <Ico>{copied ? CHECK : COPY}</Ico>
              {copied ? "¡Copiado!" : "Copiar enlace"}
            </button>
            <a href={whatsappLink(message)} target="_blank" rel="noreferrer" className={`${SECOND} max-sm:min-h-[64px] max-sm:flex-col max-sm:gap-1 max-sm:rounded-2xl max-sm:px-1 max-sm:text-[14px]`} aria-label="Enviar por WhatsApp">
              <Ico>{CHAT}</Ico>
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => {
                setMailOpen((x) => !x);
                setSentTo(null);
                setMailError(null);
              }}
              aria-expanded={mailOpen}
              className={`${SECOND} max-sm:min-h-[64px] max-sm:flex-col max-sm:gap-1 max-sm:rounded-2xl max-sm:px-1 max-sm:text-[14px] ${mailOpen ? "!bg-[#14161f] !text-white" : ""}`}
              aria-label="Enviar por correo electrónico"
            >
              <Ico>{MAIL}</Ico>
              Correo
            </button>
            <button type="button" onClick={share} className={`${SECOND} max-sm:min-h-[64px] max-sm:flex-col max-sm:gap-1 max-sm:rounded-2xl max-sm:px-1 max-sm:text-[14px]`}>
              <Ico>{SHARE}</Ico>
              Compartir
            </button>
          </div>
        </div>
      ) : (
        <button type="button" disabled={pending} onClick={() => change(true)} className={`${PRIMARY} mt-5 max-sm:w-full`}>
          <Ico>{LINK}</Ico>
          {pending ? "Creando…" : "Crear enlace"}
        </button>
      )}

      {code && mailOpen && (
        <form onSubmit={sendMail} noValidate className="mt-3 rounded-[20px] bg-[#f2f2f6] p-4">
          <label htmlFor={`invita-correo-${kind}`} className="block text-[15px] font-semibold text-ink">
            ¿A qué correo se lo mandamos?
          </label>
          <p className="mt-0.5 text-[14px] leading-snug text-ink-2">Le llega un correo con «¡Te han invitado!» y un botón para crear su cuenta.</p>
          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
            <input
              id={`invita-correo-${kind}`}
              type="email"
              inputMode="email"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              placeholder="nombre@gmail.com"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="min-h-11 min-w-0 flex-1 rounded-full bg-white px-4 text-[16px] text-ink outline-none ring-1 ring-black/[.08] focus:ring-2 focus:ring-[#ff6a1a]"
            />
            <button type="submit" disabled={sending || !to.trim()} className={PRIMARY}>
              <Ico>{MAIL}</Ico>
              {sending ? "Enviando…" : "Enviar invitación"}
            </button>
          </div>
          {sentTo && (
            <p role="status" className="mt-3 text-[15px] font-semibold text-[#1e7d3a]">
              ✓ Enviada a <span className="break-all">{sentTo}</span>. Puedes mandar otra.
            </p>
          )}
          {mailError && (
            <p role="alert" className="mt-3 text-[15px] font-semibold text-[#b91c1c]">
              {mailError}
            </p>
          )}
        </form>
      )}

      {confirm && (
        <div role="alertdialog" aria-label={confirm === "cambiar" ? "Cambiar enlace" : "Apagar enlace"} className="mt-5 rounded-[20px] bg-[#f2f2f6] p-5">
          <p className="text-[16px] leading-snug text-ink">
            {confirm === "cambiar"
              ? "El enlace de ahora dejará de valer y tendrás uno nuevo. Quien ya tiene cuenta no pierde nada."
              : "Nadie podrá crearse la cuenta con el enlace. Quien ya tiene cuenta no pierde nada."}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={() => change(confirm === "cambiar")}
              className={`inline-flex min-h-12 items-center rounded-full px-6 text-[17px] font-semibold text-white disabled:opacity-50 ${confirm === "cambiar" ? "bg-ink" : "bg-[#b91c1c]"}`}
            >
              {pending ? "Un momento…" : confirm === "cambiar" ? "Sí, cambiarlo" : "Sí, apagarlo"}
            </button>
            <button type="button" onClick={() => setConfirm(null)} className="inline-flex min-h-12 items-center rounded-full bg-white px-6 text-[17px] font-semibold text-ink">
              Cancelar
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-3 text-[15px] font-semibold text-[#b91c1c]">{error}</p>}

      {(joins.length > 0 || (code && !confirm)) && (
        <div className="mt-5 flex flex-col gap-3 border-t border-black/[.07] pt-4 sm:flex-row sm:items-center sm:justify-between">
          {joins.length > 0 ? (
            <p className="min-w-0 text-[15px] leading-relaxed text-mute">
              Han entrado con el enlace:{" "}
              {joins.map((j, i) => (
                <span key={j.id}>
                  {i > 0 && ", "}
                  <Link prefetch={false} href={`/members/${j.id}`} className="font-semibold text-ink hover:underline">
                    {j.name}
                  </Link>{" "}
                  <span className="whitespace-nowrap">({when(j.at)})</span>
                </span>
              ))}
            </p>
          ) : (
            <span />
          )}
          {code && !confirm && (
            <div className="-mx-3 flex shrink-0 flex-wrap items-center">
              <button type="button" onClick={() => setConfirm("cambiar")} className={`${QUIET} text-ink-2`}>
                Cambiar enlace
              </button>
              <button type="button" onClick={() => setConfirm("apagar")} className={`${QUIET} text-[#b91c1c]`}>
                Apagar
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
