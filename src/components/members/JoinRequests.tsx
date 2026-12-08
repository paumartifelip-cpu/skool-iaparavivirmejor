"use client";

import { useState, useTransition } from "react";
import type { JoinRequest } from "@/lib/auth/join";
import { acceptJoin, dismissJoin } from "@/lib/auth/join-actions";
import { isActionFailure } from "@/lib/core/errors";

const when = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Quien ha pedido entrar desde «Todavía no soy alumno». Un clic crea su cuenta con la contraseña que eligió él. */
export default function JoinRequests({ requests }: { requests: JoinRequest[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ email: string; pass: string | null } | null>(null);
  const [copied, setCopied] = useState(false);
  const [, start] = useTransition();
  if (!requests.length && !done) return null;
  const loginUrl = typeof window !== "undefined" ? `${window.location.origin}/login` : "/login";
  const text = !done
    ? ""
    : done.pass
      ? `¡Ya eres alumno! Entra en ${loginUrl}\nEmail: ${done.email}\nContraseña: ${done.pass}\n(Puedes cambiarla en «Mi perfil»)`
      : `¡Ya eres alumno! Entra en ${loginUrl} con tu email y la contraseña que elegiste al apuntarte.`;

  function run(email: string, fn: () => Promise<unknown>) {
    setError(null);
    setBusy(email);
    start(async () => {
      try {
        const r = await fn();
        if (isActionFailure(r)) setError(r.actionError);
        else if (r && typeof r === "object" && "pass" in r) {
          setDone(r as { email: string; pass: string | null });
          setCopied(false);
        }
      } catch {
        setError("Se ha cortado la conexión. Vuelve a intentarlo.");
      } finally {
        setBusy(null);
      }
    });
  }

  return (
    <section className="mb-6 rounded-2xl border border-[#34c759]/40 bg-[#f0fbf3] p-5">
      <h2 className="text-[17px] font-bold">
        🙋 Quieren entrar {requests.length > 0 && <span className="ml-1 rounded-full bg-[#34c759] px-2 py-0.5 text-[13px] text-white">{requests.length}</span>}
      </h2>
      {done && (
        <div className="mt-3 rounded-xl bg-white p-4 ring-1 ring-line">
          <p className="text-[14px]">
            {done.pass
              ? "Cuenta creada. Envíale esto (la contraseña solo se ve ahora):"
              : `Hecho: ${done.email} ya puede entrar con la contraseña que eligió. Si quieres, avísale con esto:`}
          </p>
          <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-page p-3 text-[13px]">{text}</pre>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(text);
                setCopied(true);
              }}
              className="rounded-full bg-ink px-4 py-1.5 text-[14px] font-semibold text-white"
            >
              {copied ? "Copiado ✓" : "Copiar mensaje"}
            </button>
            <button type="button" onClick={() => setDone(null)} className="rounded-full border border-line px-4 py-1.5 text-[14px]">
              Hecho
            </button>
          </div>
        </div>
      )}
      <ul className="mt-2 divide-y divide-[#34c759]/20">
        {requests.map((r) => (
          <li key={r.email} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold">{r.name}</div>
              <div className="truncate text-[13px] text-mute">
                {r.email} · {when(r.created_at)}
              </div>
              {r.message && <p className="mt-1 text-[14px] text-ink-2">«{r.message}»</p>}
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                disabled={!!busy}
                onClick={() => run(r.email, () => acceptJoin(r.email))}
                className="rounded-full bg-[#34c759] px-4 py-1.5 text-[14px] font-semibold text-white hover:bg-[#2fb350] disabled:opacity-50"
              >
                {busy === r.email ? "…" : "Dar acceso"}
              </button>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => run(r.email, () => dismissJoin(r.email))}
                className="rounded-full border border-line bg-white px-4 py-1.5 text-[14px] hover:bg-page disabled:opacity-50"
              >
                Descartar
              </button>
            </div>
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-[14px] text-badge">{error}</p>}
    </section>
  );
}
