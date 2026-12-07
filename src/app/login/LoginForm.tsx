"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { loginAction } from "@/lib/courses/actions";
import { sounds } from "@/lib/core/fx";
import { PROFILES_KEY, type SavedProfile } from "@/components/layout/ProfileSaver";

// Los perfiles guardados en este dispositivo (en el servidor no hay: lista vacía)
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};
const readProfiles = () => localStorage.getItem(PROFILES_KEY) || "[]";

const field =
  "w-full rounded-2xl bg-white px-5 py-4 text-[17px] text-[#0b1020] placeholder-[#0b1020]/40 shadow-[0_8px_30px_-12px_rgba(20,40,90,.25)] outline-none ring-1 ring-[#0b1020]/10 transition focus:ring-2 focus:ring-[#0a84ff]";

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
export default function LoginForm({ contactUrl }: { contactUrl?: string | null }) {
  const raw = useSyncExternalStore(subscribe, readProfiles, () => "[]");
  let profiles: SavedProfile[] = [];
  try {
    profiles = JSON.parse(raw);
  } catch {}
  const [error, action, pending] = useActionState(loginAction, null);
  // null: elegir perfil · "nuevo": email y contraseña · un email: contraseña de ese perfil
  const [pick, setPick] = useState<string | null>(null);
  const step = pick ?? (profiles.length ? null : "nuevo");
  const me = profiles.find((p) => p.email === step);
  const pass = useRef<HTMLInputElement>(null);
  const [forgot, setForgot] = useState(false);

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
      <div className="flex flex-col items-center">
        <h1 className="text-[34px] font-semibold tracking-[-0.02em] sm:text-[44px]">¿Quién va a aprender hoy?</h1>
        <div className="mt-14 flex flex-wrap items-start justify-center gap-10">
          {profiles.map((p, i) => (
            <button
              key={p.email}
              type="button"
              autoFocus={i === 0}
              onClick={() => choose(p.email)}
              onMouseEnter={() => sounds.pop()}
              onFocus={() => sounds.pop()}
              className="ps-group flex w-[150px] flex-col items-center gap-4 outline-none"
            >
              <span className="ps-sel rounded-full shadow-[0_14px_40px_-14px_rgba(20,40,90,.45)]">
                <Avatar p={p} size={132} />
              </span>
              <span className="text-[18px] font-medium leading-tight">{p.name}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => choose("nuevo")}
            onMouseEnter={() => sounds.pop()}
            onFocus={() => sounds.pop()}
            className="ps-group flex w-[150px] flex-col items-center gap-4 outline-none"
          >
            <span className="ps-sel grid h-[132px] w-[132px] place-items-center rounded-full bg-white text-[56px] font-light text-[#0b1020]/60 shadow-[0_12px_40px_-14px_rgba(20,40,90,.35)] ring-1 ring-[#0b1020]/10">+</span>
            <span className="text-[18px] font-medium leading-tight text-[#0b1020]/60">Otro usuario</span>
          </button>
        </div>
      </div>
    );

  return (
    <form action={action} className="mx-auto flex w-full max-w-[400px] flex-col items-center">
      {me ? (
        <>
          <span className="rounded-full ring-[3px] ring-[#0a84ff] ring-offset-4 ring-offset-[#f3f6fd]">
            <Avatar p={me} size={120} />
          </span>
          <h1 className="mt-5 text-[30px] font-semibold tracking-[-0.02em]">{me.name}</h1>
          <p className="mt-1 text-[15px] text-[#0b1020]/55">{me.email}</p>
          <input type="hidden" name="email" value={me.email} />
        </>
      ) : (
        <>
          <h1 className="text-[32px] font-semibold tracking-[-0.02em]">Entra en la escuela</h1>
          <p className="mt-1 text-[16px] text-[#0b1020]/55">Con tu email y tu contraseña</p>
          <input name="email" type="email" required placeholder="Email" autoComplete="email" autoFocus className={`${field} mt-8`} />
        </>
      )}
      <input
        ref={pass}
        name="password"
        type="password"
        required
        placeholder="Contraseña"
        autoComplete="current-password"
        autoFocus={!!me}
        className={`${field} ${me ? "mt-8" : "mt-3"}`}
      />
      {error && <p className="mt-3 text-[15px] text-[#d70015]">{error}</p>}
      <button
        disabled={pending}
        onMouseEnter={() => sounds.pop()}
        className="ps-sel ps-big mt-6 w-full rounded-full bg-[#0a72ef] py-4 text-[17px] font-semibold text-white transition hover:bg-[#1f84ff] disabled:opacity-60"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
      {/* Sin correo automático: quien la olvida pide una nueva al administrador (Miembros → ⋯ → Nueva contraseña). */}
      <button type="button" onClick={() => setForgot((x) => !x)} className="mt-4 text-[14px] text-[#0a72ef] hover:underline">
        ¿Has olvidado tu contraseña?
      </button>
      {forgot && (
        <p className="mt-2 rounded-2xl bg-white/70 px-4 py-3 text-center text-[14px] leading-snug text-[#0b1020]/70 ring-1 ring-black/5">
          Escribe a Pau por donde habláis siempre
          {contactUrl && (
            <>
              {" "}(o{" "}
              <a href={contactUrl} target="_blank" rel="noreferrer" className="font-semibold text-[#0a72ef] hover:underline">
                aquí
              </a>
              )
            </>
          )}{" "}
          y te pone una contraseña nueva al momento.
        </p>
      )}
      <div className="mt-6 flex gap-6 text-[14px] text-[#0b1020]/55">
        {profiles.length > 0 && (
          <button type="button" onClick={() => setPick(null)} className="hover:text-[#0b1020]">
            ‹ Cambiar de usuario
          </button>
        )}
        {me && (
          <button type="button" onClick={() => forget(me.email)} className="hover:text-[#0b1020]">
            Quitar de este dispositivo
          </button>
        )}
      </div>
    </form>
  );
}
