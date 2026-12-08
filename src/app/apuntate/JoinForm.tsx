"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { requestJoin } from "@/lib/auth/join-actions";
import { sounds } from "@/lib/core/fx";

const field =
  "w-full rounded-2xl bg-white/[.07] px-5 py-4 text-[17px] text-white placeholder-white/40 shadow-[0_8px_30px_-12px_rgba(0,0,0,.6)] outline-none ring-1 ring-white/15 backdrop-blur transition focus:ring-2 focus:ring-[#34c759]";

/** Formulario corto para pedir plaza: nombre, email y (si quiere) qué busca. */
export default function JoinForm({ price }: { price: string | null }) {
  const [sent, setSent] = useState(false);
  const [error, action, pending] = useActionState(async (prev: string | null, f: FormData) => {
    const r = await requestJoin(prev, f);
    if (r === null) setSent(true);
    return r;
  }, null);

  useEffect(() => {
    if (error) sounds.wrong();
  }, [error]);
  useEffect(() => {
    if (sent) sounds.done();
  }, [sent]);

  if (sent)
    return (
      <div className="mx-auto flex w-full max-w-[440px] flex-col items-center text-center">
        <span className="grid h-24 w-24 place-items-center rounded-full bg-[linear-gradient(160deg,#34c759,#0a8f3c)] text-[44px] shadow-[0_20px_50px_-15px_rgba(52,199,89,.6)]">✓</span>
        <h1 className="mt-7 text-[32px] font-semibold tracking-[-0.02em]">¡Solicitud enviada!</h1>
        <p className="mt-3 text-[17px] leading-snug text-white/75">
          Pau la verá muy pronto y te escribirá a tu email con tu contraseña para entrar.
        </p>
        <p className="mt-6 text-[14px] text-white/50">¿Ya eras alumno? Entonces no hace falta: entra con tu email.</p>
        <Link href="/login" className="ps-sel ps-big mt-6 w-full rounded-full bg-[rgb(255,255,255)] py-4 text-[17px] font-semibold text-[#0a0d1c] hover:bg-[rgb(229,229,234)]">
          Ir a la entrada
        </Link>
        <Link href="/" className="mt-4 text-[14px] text-white/55 hover:text-white">
          ‹ Volver al inicio
        </Link>
      </div>
    );

  return (
    <form action={action} className="mx-auto flex w-full max-w-[420px] flex-col items-center">
      <span className="grid h-20 w-20 place-items-center rounded-full bg-[linear-gradient(160deg,#34c759,#0a8f3c)] text-[40px] font-light shadow-[0_20px_50px_-15px_rgba(52,199,89,.6)]">+</span>
      <h1 className="mt-6 text-center text-[32px] font-semibold tracking-[-0.02em]">Quiero ser alumno</h1>
      <p className="mt-1 text-center text-[16px] text-white/60">Déjanos tu nombre y tu email y te damos acceso.</p>
      {price && <span className="mt-4 rounded-full bg-white/[.08] px-3.5 py-1.5 text-[14px] text-white/80 ring-1 ring-white/10">🏷️ {price}</span>}

      <input name="name" required maxLength={80} placeholder="Tu nombre" autoComplete="name" autoFocus className={`${field} mt-8`} />
      <input name="email" type="email" required maxLength={200} placeholder="Tu email" autoComplete="email" className={`${field} mt-3`} />
      <textarea
        name="message"
        rows={2}
        maxLength={500}
        placeholder="¿Qué te gustaría aprender? (si quieres)"
        className={`${field} mt-3 resize-none`}
      />
      {/* Trampa para robots: invisible para las personas */}
      <input name="web" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {error && <p className="mt-3 text-[15px] text-[#ff6961]">{error}</p>}
      <button
        disabled={pending}
        onMouseEnter={() => sounds.pop()}
        className="ps-sel ps-big mt-6 w-full rounded-full bg-[#34c759] py-4 text-[17px] font-semibold text-white transition hover:bg-[#30d158] disabled:opacity-60"
      >
        {pending ? "Enviando…" : "Pedir mi plaza"}
      </button>
      <div className="mt-6 flex flex-col items-center gap-2 text-[14px] text-white/55">
        <Link href="/login" className="hover:text-white">
          ¿Ya eres alumno? <span className="font-semibold text-[#64b5ff]">Entra aquí</span>
        </Link>
        <Link href="/" className="hover:text-white">
          ‹ Volver al inicio
        </Link>
      </div>
    </form>
  );
}
