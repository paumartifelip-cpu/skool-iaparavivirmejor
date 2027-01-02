"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useState } from "react";
import { joinWithInvite } from "@/lib/auth/invite-actions";
import { planDia } from "@/lib/billing/trial";
import { sounds } from "@/lib/core/fx";
import EmailField, { useEmailCheck } from "@/components/auth/EmailField";

const field =
  "w-full rounded-2xl bg-white px-5 py-4 max-sm:min-h-[50px] max-sm:py-3 text-[17px] text-[#14161f] placeholder-[#8e8e93] shadow-[0_8px_24px_-16px_rgba(0,0,0,.25)] outline-none ring-1 ring-black/[.08] backdrop-blur transition focus:ring-2 focus:ring-[#ff6a1a]";

/** Crear la cuenta con el enlace de invitación: nombre, email y contraseña, y dentro. */
export default function InviteForm({ code, community, trialDays = 0, planUntil = null }: { code: string; community: string; trialDays?: number; planUntil?: string | null }) {
  const [show, setShow] = useState(false);
  // Todo controlado: si algo falla no se borra lo escrito. Avisos claros en vez de los del navegador.
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const check = useEmailCheck(email);
  const [error, action, pending] = useActionState(async (prev: string | null, f: FormData) => {
    if (!name.trim()) return "Escribe tu nombre.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim().replace(/\s+/g, ""))) return "Revisa tu email: le falta algo (por ejemplo, la @ o el «.com»).";
    if (password.trim().length < 8) return `La contraseña necesita al menos 8 letras o números (ahora tiene ${password.trim().length}).`;
    if (check.stop()) return null;
    f.set("email", email.trim().replace(/\s+/g, ""));
    return joinWithInvite(prev, f);
  }, null);
  useEffect(() => {
    if (error) sounds.wrong();
  }, [error]);

  return (
    <form
      // Sin «action={…}»: React vaciaría el formulario tras cada aviso (y la casilla aparecería sin marcar).
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        startTransition(() => action(f));
      }}
      noValidate
      className="mx-auto flex w-full max-w-[420px] flex-col items-center">
      <span className="grid max-sm:hidden h-20 w-20 place-items-center rounded-full bg-[linear-gradient(160deg,#34c759,#0a8f3c)] text-[38px] shadow-[0_20px_50px_-15px_rgba(52,199,89,.6)]">🎟️</span>
      <h1 className="mt-6 max-sm:mt-0 max-sm:text-[24px] text-center text-[32px] font-semibold tracking-[-0.02em]">{planUntil ? "Tu sitio en la nueva escuela" : "¡Te han invitado!"}</h1>
      <p className="mt-1 text-center text-[16px] text-[#4a5163] sm:hidden">Crea tu cuenta y entra ahora.</p>
      <p className="mt-1 text-center text-[16px] text-[#6b7080] max-sm:hidden">Crea tu cuenta en {community} y entra ahora mismo.</p>
      {planUntil && (
        <div className="mt-4 w-full rounded-[20px] bg-white px-5 py-4 text-center ring-1 ring-black/[.08]">
          <p className="text-[18px] font-semibold leading-snug text-[#14161f]">Tu plan de Skool también vale aquí: está pagado hasta el {planDia(planUntil)}.</p>
          <p className="mt-1.5 text-[16px] leading-snug text-[#4a5163]">No pagas nada ahora. Entra siempre con el mismo email y no perderás nada de lo que hagas aquí.</p>
        </div>
      )}
      {trialDays > 0 && (
        <p className="mx-auto mt-3 w-fit rounded-full bg-white px-4 py-1.5 text-center text-[16px] font-semibold text-[#14161f] ring-1 ring-black/[.08]">
          🎁 {trialDays === 30 ? "1 mes" : trialDays === 1 ? "1 día" : `${trialDays} días`} gratis · sin tarjeta
        </p>
      )}

      <input type="hidden" name="code" value={code} />
      <input
        name="name"
        required
        maxLength={80}
        placeholder="Tu nombre"
        autoComplete="name"
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        className={`${field} mt-8 max-sm:mt-4`}
      />
      <div className="mt-3 w-full">
        <EmailField value={email} onChange={setEmail} check={check} className={field} light />
      </div>
      <div className="relative mt-3 w-full">
        <input
          name="password"
          type={show ? "text" : "password"}
          required
          minLength={8}
          maxLength={200}
          placeholder="Elige una contraseña"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={`${field} pr-14`}
        />
        <button
          type="button"
          onClick={() => setShow((x) => !x)}
          aria-label={show ? "Ocultar la contraseña" : "Ver la contraseña"}
          title={show ? "Ocultar la contraseña" : "Ver la contraseña"}
          className="absolute right-2 top-1/2 grid h-10 w-10 max-sm:right-1 max-sm:h-12 max-sm:w-12 -translate-y-1/2 place-items-center rounded-full text-[#6b7080] hover:bg-[#ececf1] hover:text-[#14161f]"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {show && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
      <p className="mt-2 w-full px-2 text-[16px] leading-snug text-[#4a5163] sm:hidden">Mínimo 8 letras o números. Apúntatela.</p>
      <p className="mt-2 w-full px-2 text-[13px] text-[#6b7080] max-sm:hidden">Mínimo 8 letras o números. Apúntatela: es la que usarás para entrar desde cualquier móvil u ordenador.</p>
      {error && <p className="mt-3 text-center text-[15px] text-[#c62828]">{error}</p>}
      <button
        disabled={pending}
        onMouseEnter={() => sounds.pop()}
        className="ps-sel ps-big mt-6 max-sm:mt-3 max-sm:min-h-[50px] w-full rounded-full bg-[#ff6a1a] py-4 max-sm:py-3 text-[17px] font-semibold text-white transition hover:bg-[#f25c0c] disabled:opacity-60"
      >
        {pending ? "Creando tu cuenta…" : "Crear mi cuenta y entrar"}
      </button>
      <p className="mt-3 w-full text-center text-[12px] leading-snug text-[#6b7080] max-sm:text-[#4a5163]">
        Al continuar aceptas el <Link href="/legal/aviso" className="underline hover:text-[#14161f]">aviso legal</Link> y la{" "}
        <Link href="/legal/privacidad" className="underline hover:text-[#14161f]">política de privacidad</Link>.
      </p>
      <Link href="/login" className="mt-6 max-sm:mt-2 max-sm:py-3 text-[14px] text-[#6b7080] hover:text-[#14161f]">
        ¿Ya tienes cuenta? <span className="font-semibold text-[#0a72ef]">Entra aquí</span>
      </Link>
    </form>
  );
}
