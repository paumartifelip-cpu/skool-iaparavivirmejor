"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { loginAction } from "@/lib/courses/actions";
import { emailLoginLinkAction } from "@/lib/auth/login-link-actions";
import { sounds } from "@/lib/core/fx";
import { PROFILES_KEY, type SavedProfile } from "@/components/layout/ProfileSaver";

// Los perfiles guardados en este dispositivo (en el servidor no hay: lista vacía)
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};
const readProfiles = () => localStorage.getItem(PROFILES_KEY) || "[]";

const field =
  "w-full rounded-2xl bg-white/[.07] px-5 py-4 max-sm:min-h-[50px] max-sm:py-3 text-[17px] text-white placeholder-white/40 shadow-[0_8px_30px_-12px_rgba(0,0,0,.6)] outline-none ring-1 ring-white/15 backdrop-blur transition focus:ring-2 focus:ring-[#0a84ff]";

function Avatar({ p, size }: { p: { name: string; avatar: string | null }; size: number }) {
  return p.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={p.avatar} alt="" className="rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      className="grid place-items-center rounded-full bg-[linear-gradient(160deg,#0a84ff,#5b2be0)] font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {p.name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** Entrada estilo consola: eliges tu perfil (guardado en este dispositivo) y pones la contraseña. */
export default function LoginForm({ contactUrl, canEmail = false }: { contactUrl?: string | null; canEmail?: boolean }) {
  const raw = useSyncExternalStore(subscribe, readProfiles, () => "[]");
  let profiles: SavedProfile[] = [];
  try {
    profiles = JSON.parse(raw);
  } catch {}
  const [error, action, pending] = useActionState(loginAction, null);
  const [sent, linkAction, sending] = useActionState(emailLoginLinkAction, null);
  // null: elegir perfil · "nuevo": email y contraseña · un email: contraseña de ese perfil
  const [pick, setPick] = useState<string | null>(null);
  const step = pick ?? (profiles.length ? null : "nuevo");
  const me = profiles.find((p) => p.email === step);
  const pass = useRef<HTMLInputElement>(null);
  const [forgot, setForgot] = useState(false);
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  // El email se guarda en el estado: si la contraseña falla, no hay que volver a escribirlo.
  // Si viene de «Ya eres alumno… Entrar» (al apuntarse o tras pagar), llega ya escrito.
  const [email, setEmail] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      const e = sessionStorage.getItem("login_email");
      if (!e) return;
      sessionStorage.removeItem("login_email");
      setEmail(e);
      setPick("nuevo");
      setTimeout(() => pass.current?.focus(), 50);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (error) sounds.wrong();
  }, [error]);

  function choose(email: string) {
    sounds.done();
    setPick(email);
    setTimeout(() => pass.current?.focus(), 50);
  }
  function forget(email: string) {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles.filter((p) => p.email !== email)));
    window.dispatchEvent(new Event("storage"));
    setPick(null);
  }

  if (step === null)
    return (
      <div className="flex flex-col items-center max-sm:w-full">
        <h1 className="text-[34px] max-sm:text-[24px] max-sm:text-center max-sm:leading-tight font-semibold tracking-[-0.02em] sm:text-[44px]">¿Quién va a aprender hoy?</h1>
        <div className="mt-14 flex flex-wrap items-start justify-center gap-10 max-sm:mt-5 max-sm:w-full max-sm:flex-col max-sm:gap-3">
          {profiles.map((p, i) => (
            <button
              key={p.email}
              type="button"
              autoFocus={i === 0}
              onClick={() => choose(p.email)}
              className="ps-group flex w-[150px] flex-col items-center gap-4 outline-none max-sm:w-full max-sm:flex-row max-sm:rounded-[22px] max-sm:bg-white/[.07] max-sm:p-3 max-sm:text-left max-sm:ring-1 max-sm:ring-white/15"
            >
              <span className="ps-sel rounded-full max-sm:shrink-0 max-sm:[&>*]:!h-14 max-sm:[&>*]:!w-14 max-sm:[&>*]:!text-[24px] shadow-[0_14px_40px_-14px_rgba(0,0,0,.7)]">
                <Avatar p={p} size={132} />
              </span>
              <span className="text-[18px] font-medium leading-tight">{p.name}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => choose("nuevo")}
            className="ps-group flex w-[150px] flex-col items-center gap-4 outline-none max-sm:w-full max-sm:flex-row max-sm:rounded-[22px] max-sm:bg-white/[.07] max-sm:p-3 max-sm:text-left max-sm:ring-1 max-sm:ring-white/15"
          >
            <span className="ps-sel grid h-[132px] w-[132px] max-sm:h-14 max-sm:w-14 max-sm:shrink-0 max-sm:text-[27px] place-items-center rounded-full bg-white/[.07] text-[56px] font-light text-white/60 shadow-[0_12px_40px_-14px_rgba(0,0,0,.7)] ring-1 ring-white/15">+</span>
            <span className="text-[18px] font-medium leading-tight text-white/60">Otro usuario</span>
          </button>
        </div>
        <Link href="/apuntate" className="mt-12 max-sm:mt-4 max-sm:min-h-12 max-sm:py-3 text-[15px] text-white/60 hover:text-white">
          ¿Todavía no eres alumno? <span className="font-semibold text-[#34c759]">Hazte alumno</span>
        </Link>
      </div>
    );

  return (
    <form action={action} className="mx-auto flex w-full max-w-[400px] flex-col items-center">
      {me ? (
        <>
          <span className="rounded-full ring-[3px] ring-[#0a84ff] ring-offset-4 ring-offset-[#070a17]">
            <span className="contents max-sm:[&>*]:!h-[72px] max-sm:[&>*]:!w-[72px] max-sm:[&>*]:!text-[30px]">
              <Avatar p={me} size={120} />
            </span>
          </span>
          <h1 className="mt-5 max-sm:mt-3 max-sm:text-[23px] text-[30px] font-semibold tracking-[-0.02em]">{me.name}</h1>
          <p className="mt-1 text-[15px] text-white/55">{me.email}</p>
          <input type="hidden" name="email" value={me.email} />
        </>
      ) : (
        <>
          <span className="mb-6 grid max-sm:hidden h-20 w-20 place-items-center rounded-full bg-[#0a72ef] text-[36px] shadow-[0_20px_50px_-15px_rgba(10,114,239,.7)]">✓</span>
          <h1 className="text-[32px] max-sm:text-[24px] font-semibold tracking-[-0.02em]">Ya soy alumno</h1>
          <p className="mt-1 text-[16px] text-white/55 max-sm:hidden">Entra con tu email y tu contraseña</p>
          <input
            name="email"
            type="email"
            required
            placeholder="Email"
            autoComplete="email"
            inputMode="email"
            autoFocus={!email}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${field} mt-8 max-sm:mt-4`}
          />
        </>
      )}
      <div className={`relative w-full ${me ? "mt-8 max-sm:mt-4" : "mt-3"}`}>
        <input
          ref={pass}
          name="password"
          type={show ? "text" : "password"}
          required
          placeholder="Contraseña"
          autoComplete="current-password"
          autoFocus={!!me}
          onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}
          onBlur={() => setCaps(false)}
          className={`${field} pr-14`}
        />
        <button
          type="button"
          onClick={() => {
            setShow((x) => !x);
            pass.current?.focus();
          }}
          aria-label={show ? "Ocultar la contraseña" : "Ver la contraseña"}
          title={show ? "Ocultar la contraseña" : "Ver la contraseña"}
          className="absolute right-2 top-1/2 grid h-10 w-10 max-sm:right-1 max-sm:h-12 max-sm:w-12 -translate-y-1/2 place-items-center rounded-full text-white/55 hover:bg-white/10 hover:text-white"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {show && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
      {caps && <p className="mt-2 text-[14px] text-[#ffd60a]">⇪ Tienes las mayúsculas activadas</p>}
      {error && <p className="mt-3 text-[15px] text-[#ff6961]">{error}</p>}
      {error && /incorrect/.test(error) && !show && (
        <p className="mt-1 text-center text-[14px] text-white/60">Pulsa el ojo 👁 para ver lo que escribes y revisa mayúsculas y espacios.</p>
      )}
      <button
        disabled={pending}
        className="ps-sel ps-big mt-6 max-sm:mt-4 max-sm:min-h-[50px] w-full rounded-full bg-[#0a72ef] py-4 max-sm:py-3 text-[17px] font-semibold text-white transition hover:bg-[#1f84ff] disabled:opacity-60"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
      <button type="button" onClick={() => setForgot((x) => !x)} className="mt-4 max-sm:mt-1 max-sm:min-h-12 text-[14px] text-[#64b5ff] hover:underline">
        ¿Has olvidado tu contraseña?
      </button>
      {/* Con correo: le llega el enlace para entrar sin contraseña (el mismo que Pau hace en Miembros → ⋯). */}
      {forgot && canEmail && (
        <div className="mt-2 w-full rounded-2xl bg-white/[.07] px-4 py-4 text-center text-[14px] leading-snug text-white/75 ring-1 ring-white/10">
          {sent?.ok ? (
            <p className="text-white">📬 {sent.msg}</p>
          ) : (
            <>
              <p>
                Te mandamos un enlace {me ? <>a <b className="text-white">{me.email}</b></> : "a tu email"} para entrar sin contraseña. Luego puedes ponerte una nueva.
              </p>
              {!me && !email.trim() && <p className="mt-1 text-white/55">Escribe arriba tu email.</p>}
              {/* Usa el mismo formulario (el email ya está en él); formNoValidate: no pide la contraseña */}
              <button
                formAction={linkAction}
                formNoValidate
                disabled={sending || (!me && !email.trim())}
                className="ps-sel mt-3 max-sm:min-h-[50px] max-sm:w-full rounded-full bg-white px-5 py-2.5 text-[15px] font-semibold text-[#0a0d1c] hover:bg-[rgb(229,229,234)] disabled:opacity-50"
              >
                {sending ? "Enviando…" : "Enviarme un enlace"}
              </button>
              {sent && !sent.ok && <p className="mt-2 text-[#ff6961]">{sent.msg}</p>}
            </>
          )}
        </div>
      )}
      {forgot && !canEmail && (
        <p className="mt-2 rounded-2xl bg-white/[.07] px-4 py-3 text-center text-[14px] leading-snug text-white/75 ring-1 ring-white/10">
          Escribe a Pau por donde habláis siempre
          {contactUrl && (
            <>
              {" "}(o{" "}
              <a href={contactUrl} target="_blank" rel="noreferrer" className="font-semibold text-[#64b5ff] hover:underline">
                aquí
              </a>
              )
            </>
          )}{" "}
          y te manda un enlace para entrar con un solo toque, sin contraseña.
        </p>
      )}
      <div className="mt-6 flex gap-6 text-[14px] text-white/55 max-sm:mt-1 max-sm:flex-wrap max-sm:justify-center max-sm:gap-x-5 max-sm:gap-y-0 max-sm:[&>button]:min-h-12">
        {profiles.length > 0 && (
          <button type="button" onClick={() => setPick(null)} className="hover:text-white">
            ‹ Cambiar de usuario
          </button>
        )}
        {me && (
          <button type="button" onClick={() => forget(me.email)} className="hover:text-white">
            Quitar de este dispositivo
          </button>
        )}
      </div>
      {!me && (
        <Link href="/apuntate" className="mt-8 max-sm:mt-1 w-full rounded-2xl bg-white/[.06] px-5 py-4 text-center text-[15px] text-white/70 ring-1 ring-white/10 hover:bg-white/[.1] hover:text-white">
          ¿Todavía no eres alumno? <span className="font-semibold text-[#34c759]">Hazte alumno ›</span>
        </Link>
      )}
    </form>
  );
}
