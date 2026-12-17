"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { setPasswordFromLink } from "@/lib/auth/login-link-actions";
import { sounds } from "@/lib/core/fx";

const field =
  "w-full rounded-2xl bg-white px-5 py-4 text-[17px] text-[#14161f] placeholder-[#8e8e93] shadow-[0_8px_24px_-16px_rgba(0,0,0,.25)] outline-none ring-1 ring-black/[.08] backdrop-blur transition focus:ring-2 focus:ring-[#ff6a1a]";

/** Contraseña nueva después de entrar con el enlace. Es opcional: en este dispositivo ya está dentro. */
export default function NewPasswordForm({ name }: { name: string }) {
  const [error, action, pending] = useActionState(setPasswordFromLink, null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (error) sounds.wrong();
  }, [error]);
  const first = name.trim().split(/\s+/)[0] || name;
  return (
    <form action={action} className="mx-auto flex w-full max-w-[420px] flex-col items-center text-center">
      <span className="grid h-20 w-20 place-items-center rounded-full bg-[linear-gradient(160deg,#34c759,#0a8f3c)] text-[38px] shadow-[0_20px_50px_-15px_rgba(52,199,89,.6)]">✓</span>
      <h1 className="mt-6 text-[32px] font-semibold tracking-[-0.02em]">¡Ya estás dentro, {first}!</h1>
      <p className="mt-2 text-[17px] leading-snug text-[#4a5163]">
        En este dispositivo no tendrás que volver a entrar. Si quieres, ponte ahora una contraseña nueva para entrar desde otro móvil u ordenador.
      </p>
      <div className="relative mt-8 w-full">
        <input
          name="password"
          type={show ? "text" : "password"}
          required
          minLength={8}
          maxLength={200}
          placeholder="Contraseña nueva (mín. 8 caracteres)"
          autoComplete="new-password"
          className={`${field} pr-14`}
        />
        <button
          type="button"
          onClick={() => setShow((x) => !x)}
          aria-label={show ? "Ocultar la contraseña" : "Ver la contraseña"}
          title={show ? "Ocultar la contraseña" : "Ver la contraseña"}
          className="absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-[#6b7080] hover:bg-[#ececf1] hover:text-[#14161f]"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {show && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
      {error && <p className="mt-3 text-[15px] text-[#c62828]">{error}</p>}
      <button
        disabled={pending}
        onMouseEnter={() => sounds.pop()}
        className="ps-sel ps-big mt-6 w-full rounded-full bg-[#14161f] py-4 text-[17px] font-semibold text-white transition hover:bg-black disabled:opacity-60"
      >
        {pending ? "Guardando…" : "Guardar contraseña"}
      </button>
      <Link href="/inicio" className="mt-5 text-[15px] font-semibold text-[#4a5163] hover:text-[#14161f]">
        Ahora no, seguir ›
      </Link>
    </form>
  );
}
