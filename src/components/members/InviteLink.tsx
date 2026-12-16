"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, useTransition } from "react";
import { Plegable } from "@/components/game/Movil";
import { changeInvite } from "@/lib/auth/invite-actions";
import { isActionFailure } from "@/lib/core/errors";
import { whatsappLink } from "@/lib/community/whatsapp";

const noop = () => () => {};
const when = (sql: string) => new Date(sql.replace(" ", "T") + (/[zZ+]/.test(sql) ? "" : "Z")).toLocaleDateString("es-ES", { day: "numeric", month: "short" });

/** Solo para Pau: el enlace de invitación que se pasa por WhatsApp. Quien lo abre se crea la cuenta y entra sin esperar. */
export default function InviteLink({ code: initial, joins }: { code: string; joins: { id: string; name: string; at: string }[] }) {
  const [code, setCode] = useState(initial);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<"cambiar" | "apagar" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const url = code ? `${origin}/invitacion/${code}` : "";
  const message = `¡Hola! Ya tienes tu sitio en la nueva escuela IA para Vivir Mejor.\nToca el enlace, crea tu cuenta y entra:\n${url}`;

  function change(on: boolean) {
    setError(null);
    start(async () => {
      const r = await changeInvite(on);
      if (isActionFailure(r)) setError(r.actionError);
      else {
        setCode(r);
        setCopied(false);
        setConfirm(null);
      }
    });
  }

  return (
    <div className="mb-6 max-sm:mb-4">
    <Plegable icon="🎟️" title="Enlace de invitación">
    <section className="rounded-2xl border border-[#0071e3]/30 bg-[#eef5ff] p-5">
      <h2 className="text-[17px] font-bold max-sm:hidden">🎟️ Enlace de invitación</h2>
      {code ? (
        <>
          <p className="mt-1 text-[14px] text-ink-2">
            Pásalo por WhatsApp: quien lo abre se crea la cuenta y entra al momento, sin que tengas que aceptarle.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-white px-3 py-2 text-[14px] ring-1 ring-line">{url.replace(/^https?:\/\//, "") || "…"}</code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(url);
                setCopied(true);
              }}
              className="rounded-full bg-ink px-4 py-2 max-sm:min-h-12 max-sm:py-3 text-[14px] font-semibold text-white"
            >
              {copied ? "Copiado ✓" : "Copiar enlace"}
            </button>
            <a
              href={whatsappLink(message)}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-[#25d366] px-4 py-2 max-sm:min-h-12 max-sm:py-3 text-[14px] font-semibold text-white hover:brightness-105"
            >
              Enviar por WhatsApp
            </a>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-mute">
            <span>¿Se ha compartido donde no debía?</span>
            <button type="button" onClick={() => setConfirm("cambiar")} className="max-sm:min-h-12 font-semibold text-[#0071e3] hover:underline">
              Cambiar enlace
            </button>
            <button type="button" onClick={() => setConfirm("apagar")} className="max-sm:min-h-12 font-semibold text-[#c00] hover:underline">
              Apagar
            </button>
          </div>
        </>
      ) : (
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <p className="text-[14px] text-ink-2">Apagado: ahora solo se entra pidiendo plaza y con tu permiso.</p>
          <button type="button" disabled={pending} onClick={() => change(true)} className="rounded-full bg-ink px-4 py-2 max-sm:min-h-12 max-sm:py-3 text-[14px] font-semibold text-white disabled:opacity-50">
            {pending ? "Creando…" : "Crear enlace"}
          </button>
        </div>
      )}
      {confirm && (
        <div className="mt-3 rounded-xl bg-white p-4 ring-1 ring-line">
          <p className="text-[14px]">
            {confirm === "cambiar"
              ? "El enlace de ahora dejará de valer y tendrás uno nuevo. Quien ya tiene cuenta no pierde nada."
              : "Nadie podrá crearse la cuenta con el enlace. Quien ya tiene cuenta no pierde nada."}
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => change(confirm === "cambiar")}
              className={`rounded-full px-4 py-1.5 max-sm:min-h-12 text-[14px] font-semibold text-white disabled:opacity-50 ${confirm === "cambiar" ? "bg-[#0071e3]" : "bg-[#c00]"}`}
            >
              {pending ? "Un momento…" : confirm === "cambiar" ? "Sí, cambiarlo" : "Sí, apagarlo"}
            </button>
            <button type="button" onClick={() => setConfirm(null)} className="rounded-full border border-line px-4 py-1.5 max-sm:min-h-12 text-[14px]">
              Cancelar
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-[14px] text-[#c00]">{error}</p>}
      {joins.length > 0 && (
        <p className="mt-3 text-[13px] text-mute">
          Han entrado con el enlace:{" "}
          {joins.map((j, i) => (
            <span key={j.id}>
              {i > 0 && ", "}
              <Link prefetch={false} href={`/members/${j.id}`} className="font-semibold text-ink hover:underline">
                {j.name}
              </Link>{" "}
              ({when(j.at)})
            </span>
          ))}
        </p>
      )}
    </section>
    </Plegable>
    </div>
  );
}
