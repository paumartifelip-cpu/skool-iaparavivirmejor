"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { requestJoin } from "@/lib/auth/join-actions";
import { sounds } from "@/lib/core/fx";

const field =
  "w-full rounded-2xl bg-white/[.07] px-5 py-4 text-[17px] text-white placeholder-white/40 shadow-[0_8px_30px_-12px_rgba(0,0,0,.6)] outline-none ring-1 ring-white/15 backdrop-blur transition focus:ring-2 focus:ring-[#34c759]";

/** Formulario corto para pedir plaza: nombre, email, la contraseña que usará para entrar y (si quiere) qué busca. */
export default function JoinForm({ price }: { price: string | null }) {
  const [sent, setSent] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [error, action, pending] = useActionState(async (prev: string | null, f: FormData) => {
    const r = await requestJoin(prev, f);
    if (r === null) setSent(String(f.get("email") ?? "").trim().toLowerCase());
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
          Pau la verá muy pronto. Cuando te dé acceso, entra con tu email y la contraseña que acabas de elegir.
        </p>
        {/* Se enseña el email tal cual: si está mal escrito, es el momento de verlo (luego no podría entrar). */}
        <p className="mt-4 rounded-2xl bg-white/[.07] px-4 py-3 text-[15px] text-white/80 ring-1 ring-white/10">
          Tu email: <b className="break-all text-white">{sent}</b>
          <br />
          <span className="text-white/55">¿Está mal escrito? </span>
          <button type="button" onClick={() => setSent(null)} className="font-semibold text-[#64b5ff] hover:underline">
            Corrígelo y vuelve a enviar
          </button>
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
      <p className="mt-1 text-center text-[16px] text-white/60">Déjanos tus datos y elige tu contraseña. Cuando te demos acceso, ya podrás entrar.</p>
      {price && <span className="mt-4 rounded-full bg-white/[.08] px-3.5 py-1.5 text-[14px] text-white/80 ring-1 ring-white/10">🏷️ {price}</span>}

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
      <p className="mt-3 w-full text-center text-[12px] leading-snug text-white/45">
        Al continuar aceptas el <Link href="/legal/aviso" className="underline hover:text-white">aviso legal</Link> y la{" "}
        <Link href="/legal/privacidad" className="underline hover:text-white">política de privacidad</Link>.
      </p>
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
