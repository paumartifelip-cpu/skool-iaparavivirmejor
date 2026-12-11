"use client";

import { useActionState, useEffect } from "react";
import { enterWithLink } from "@/lib/auth/login-link-actions";
import { sounds } from "@/lib/core/fx";

/** Un solo botón: «Entrar». */
export default function EnterForm({ token, name }: { token: string; name: string }) {
  const [error, action, pending] = useActionState(enterWithLink, null);
  useEffect(() => {
    if (error) sounds.wrong();
  }, [error]);
  const first = name.trim().split(/\s+/)[0] || name;
  return (
    <form action={action} className="mx-auto flex w-full max-w-[420px] flex-col items-center text-center">
      <span className="grid h-20 w-20 place-items-center rounded-full bg-[linear-gradient(160deg,#0a84ff,#5b2be0)] text-[38px] shadow-[0_20px_50px_-15px_rgba(10,114,239,.7)]">👋</span>
      <h1 className="mt-6 text-[32px] font-semibold tracking-[-0.02em]">Hola, {first}</h1>
      <p className="mt-2 text-[17px] leading-snug text-white/65">Pau te ha preparado un enlace para entrar. Sin email ni contraseña: pulsa el botón y ya estás dentro.</p>
      <input type="hidden" name="token" value={token} />
      {error && <p className="mt-5 text-[15px] text-[#ff6961]">{error}</p>}
      <button
        autoFocus
        disabled={pending}
        onMouseEnter={() => sounds.pop()}
        className="ps-sel ps-big mt-8 w-full rounded-full bg-[#0a72ef] py-4 text-[18px] font-semibold text-white transition hover:bg-[#1f84ff] disabled:opacity-60"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
      <p className="mt-4 text-[13px] text-white/45">Este enlace es solo para ti: sirve una vez y caduca en 48 horas.</p>
    </form>
  );
}
