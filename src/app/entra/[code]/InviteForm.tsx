"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { joinWithInvite } from "@/lib/auth/invite-actions";
import { sounds } from "@/lib/core/fx";

const field =
  "w-full rounded-2xl bg-white/[.07] px-5 py-4 text-[17px] text-white placeholder-white/40 shadow-[0_8px_30px_-12px_rgba(0,0,0,.6)] outline-none ring-1 ring-white/15 backdrop-blur transition focus:ring-2 focus:ring-[#34c759]";

/** Crear la cuenta con el enlace de invitación: nombre, email y contraseña, y dentro. */
export default function InviteForm({ code, community }: { code: string; community: string }) {
  const [show, setShow] = useState(false);
  const [error, action, pending] = useActionState(joinWithInvite, null);
  useEffect(() => {
    if (error) sounds.wrong();
  }, [error]);

  return (
    <form action={action} className="mx-auto flex w-full max-w-[420px] flex-col items-center">
      <span className="grid h-20 w-20 place-items-center rounded-full bg-[linear-gradient(160deg,#34c759,#0a8f3c)] text-[38px] shadow-[0_20px_50px_-15px_rgba(52,199,89,.6)]">🎟️</span>
      <h1 className="mt-6 text-center text-[32px] font-semibold tracking-[-0.02em]">¡Te han invitado!</h1>
      <p className="mt-1 text-center text-[16px] text-white/60">Crea tu cuenta en {community} y entra ahora mismo.</p>

      <input type="hidden" name="code" value={code} />
      <input name="name" required maxLength={80} placeholder="Tu nombre" autoComplete="name" autoFocus className={`${field} mt-8`} />
      <input name="email" type="email" required maxLength={200} placeholder="Tu email" autoComplete="email" className={`${field} mt-3`} />
      <div className="relative mt-3 w-full">
        <input
          name="password"
          type={show ? "text" : "password"}
          required
          minLength={8}
          maxLength={200}
          placeholder="Elige tu contraseña (mín. 8 caracteres)"
          autoComplete="new-password"
          className={`${field} pr-14`}
        />
        <button
          type="button"
          onClick={() => setShow((x) => !x)}
          aria-label={show ? "Ocultar la contraseña" : "Ver la contraseña"}
          title={show ? "Ocultar la contraseña" : "Ver la contraseña"}
          className="absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-white/55 hover:bg-white/10 hover:text-white"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {show && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
      <p className="mt-2 w-full px-2 text-[13px] text-white/45">Apúntate la contraseña: es la que usarás para entrar desde cualquier móvil u ordenador.</p>
      {/* Trampa para robots: invisible para las personas */}
      <input name="web" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {error && <p className="mt-3 text-center text-[15px] text-[#ff6961]">{error}</p>}
      <button
        disabled={pending}
        onMouseEnter={() => sounds.pop()}
        className="ps-sel ps-big mt-6 w-full rounded-full bg-[#34c759] py-4 text-[17px] font-semibold text-white transition hover:bg-[#30d158] disabled:opacity-60"
      >
        {pending ? "Creando tu cuenta…" : "Crear mi cuenta y entrar"}
      </button>
      <p className="mt-3 w-full text-center text-[12px] leading-snug text-white/45">
        Al continuar aceptas el <Link href="/legal/aviso" className="underline hover:text-white">aviso legal</Link> y la{" "}
        <Link href="/legal/privacidad" className="underline hover:text-white">política de privacidad</Link>.
      </p>
      <Link href="/login" className="mt-6 text-[14px] text-white/55 hover:text-white">
        ¿Ya tienes cuenta? <span className="font-semibold text-[#64b5ff]">Entra aquí</span>
      </Link>
    </form>
  );
}
