"use client";

import { useEffect, useRef, useState } from "react";
import EmailField, { useEmailCheck } from "@/components/auth/EmailField";
import { haptic, sounds } from "@/lib/core/fx";
import { onForm } from "@/lib/core/on-form";
import { EMPTY_SLICES, type Group } from "@/lib/ruleta/prizes";
import Wheel from "./Wheel";

const field =
  "min-h-[52px] w-full rounded-2xl bg-white px-4 py-3 text-[17px] text-[#14161f] placeholder-[#6b7080] outline-none ring-1 ring-black/15 transition focus:ring-2 focus:ring-[#2853b0]";
const main = "min-h-[54px] w-full rounded-full bg-[#14161f] px-6 text-[18px] font-bold text-white transition hover:bg-black disabled:opacity-60";

const TEXT: Record<Group, { title: string; intro: string }> = {
  skool: { title: "Tu ruleta de alumno", intro: "Como ya estás en la academia, aquí están los premios mejores." },
  nuevo: { title: "Tu ruleta de bienvenida", intro: "Aquí están los premios para quien todavía no está en la academia." },
};

/** Primero, ¿estás en Skool?; después, el nombre y el email; y al final, la ruleta de tu grupo. */
export default function Ruleta({ prizes, test, school }: { prizes: Record<Group, string[]>; test: boolean; school: string }) {
  const [group, setGroup] = useState<Group | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [angle, setAngle] = useState(0);
  const [ms, setMs] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [won, setWon] = useState<number | null>(null);
  const target = useRef(0);
  const title = useRef<HTMLHeadingElement>(null);
  const check = useEmailCheck(email);

  // Al cambiar de paso: arriba del todo y el lector de pantalla lee el título nuevo
  const step = group === null ? 0 : ready ? 2 : 1;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [step]);

  const pick = (g: Group) => {
    sounds.pop();
    setGroup(g);
  };
  const back = () => {
    setGroup(null);
    setReady(false);
    setError("");
    setWon(null);
    setMs(0);
    setAngle(0);
  };
  const save = () => {
    if (!name.trim()) return setError("Escribe tu nombre y apellido.");
    if (name.trim().split(/\s+/).length < 2) return setError("Falta tu apellido.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim().replace(/\s+/g, ""))) return setError("Revisa tu email: le falta algo (por ejemplo, la @ o el «.com»).");
    if (check.stop()) return setError("");
    setError("");
    setReady(true);
  };

  const list = group ? prizes[group] : [];
  const labels = list.length ? list : Array.from({ length: EMPTY_SLICES }, () => "?");

  // Solo de prueba: cuando haya premios de verdad, el que toca lo decide el servidor.
  const spin = () => {
    if (spinning || won !== null) return;
    const size = 360 / labels.length;
    const i = Math.floor(Math.random() * labels.length);
    target.current = i;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setSpinning(true);
    setMs(calm ? 300 : 5200);
    setAngle((calm ? 0 : 360 * 6) + 360 - (i * size + size * (0.25 + Math.random() * 0.5)));
    haptic();
    sounds.pop();
  };
  const stop = () => {
    if (!spinning) return;
    setSpinning(false);
    setWon(target.current);
    haptic([20, 40, 20]);
    sounds.shimmer();
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f2f2f6] text-[#14161f]">
      {test && <p className="bg-[#14161f] px-4 py-2.5 text-center text-[16px] font-semibold text-white">Modo de prueba: no se guarda ni se envía nada</p>}
      <header className="flex items-center justify-between gap-3 px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
        <span className="flex min-w-0 items-center gap-2.5 text-[16px] font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo-192.png" alt="" className="h-9 w-9 shrink-0 rounded-[10px]" />
          La ruleta de Pau
        </span>
        {group && !spinning && won === null && (
          <button type="button" onClick={back} className="min-h-12 shrink-0 px-2 text-[16px] font-semibold text-[#2853b0] hover:underline">
            ‹ Volver
          </button>
        )}
      </header>

      <main key={step} className={`entry-in mx-auto flex w-full flex-1 flex-col justify-center px-5 py-6 ${step === 0 ? "max-w-[820px]" : "max-w-[460px]"}`}>
        {group === null ? (
          <>
            <h1 ref={title} tabIndex={-1} style={{ outline: "none" }} className="text-center text-[30px] font-bold leading-[1.12] tracking-[-0.02em] lg:text-[48px]">
              ¿Ya estás en la academia de Pau en Skool?
            </h1>
            <p className="mx-auto mt-3 max-w-[520px] text-center text-[17px] leading-snug text-[#4a5163] lg:text-[20px]">
              Hay dos ruletas. <b className="text-[#14161f]">Si ya estás en Skool, te tocan premios mejores.</b> Cada persona gira una sola vez, en la suya.
            </p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:mt-10">
              <button type="button" onClick={() => pick("skool")} className="flex min-h-[132px] flex-col items-start justify-between gap-4 rounded-[26px] bg-[#2853b0] p-5 text-left text-white transition hover:brightness-110 lg:min-h-[200px] lg:p-7">
                <span className="rounded-full bg-[#f7d150] px-3 py-1 text-[16px] font-bold text-[#14161f]">★ Premios mejores</span>
                <span className="text-[24px] font-bold leading-tight lg:text-[30px]">Sí, ya estoy en la academia ›</span>
              </button>
              <button type="button" onClick={() => pick("nuevo")} className="flex min-h-[132px] flex-col items-start justify-between gap-4 rounded-[26px] bg-white p-5 text-left ring-2 ring-[#14161f] transition hover:bg-[#fafafa] lg:min-h-[200px] lg:p-7">
                <span className="rounded-full bg-[#e9e9ef] px-3 py-1 text-[16px] font-bold">Premios de bienvenida</span>
                <span className="text-[24px] font-bold leading-tight lg:text-[30px]">Todavía no ›</span>
              </button>
            </div>
          </>
        ) : !test ? (
          <div className="text-center">
            <Wheel labels={labels} angle={0} ms={0} gold={group === "skool"} onStop={() => {}} />
            <h1 ref={title} tabIndex={-1} style={{ outline: "none" }} className="mt-7 text-[28px] font-bold tracking-[-0.02em]">{TEXT[group].title}</h1>
            <p className="mt-2 text-[17px] leading-snug text-[#4a5163]">{TEXT[group].intro}</p>
            <p className="mt-5 rounded-2xl bg-white px-4 py-4 text-[17px] font-semibold ring-1 ring-black/10">Abre muy pronto. Estamos preparando los premios.</p>
          </div>
        ) : !ready ? (
          <form noValidate onSubmit={onForm(save)}>
            <h1 ref={title} tabIndex={-1} style={{ outline: "none" }} className="text-[30px] font-bold leading-tight tracking-[-0.02em]">¿Cómo te llamas?</h1>
            <p className="mt-2 text-[17px] leading-snug text-[#4a5163]">
              {group === "skool" ? "Pon tu nombre y apellido, y el email que usas en Skool. Solo puedes girar una vez." : "Pon tu nombre y apellido, y tu email. Solo puedes girar una vez."}
            </p>
            <div className="mt-6 grid gap-3">
              <input name="name" aria-label="Nombre y apellido" placeholder="Nombre y apellido" autoComplete="name" maxLength={80} value={name} onChange={(e) => (setName(e.target.value), setError(""))} className={field} />
              <EmailField value={email} onChange={(v) => (setEmail(v), setError(""))} check={check} className={field} placeholder={group === "skool" ? "Tu email de Skool" : "Tu email"} light hint={false} />
            </div>
            {error && <p role="alert" className="mt-3 rounded-2xl bg-[#fdecec] px-4 py-3 text-[16px] font-semibold text-[#b91c1c]">{error}</p>}
            <button className={`${main} mt-5`}>Ir a mi ruleta</button>
          </form>
        ) : (
          <div className="text-center">
            <h1 ref={title} tabIndex={-1} style={{ outline: "none" }} className="mb-6 text-[28px] font-bold tracking-[-0.02em] [overflow-wrap:anywhere]">
              {TEXT[group].title}, {name.trim().split(/\s+/)[0]}
            </h1>
            <Wheel labels={labels} angle={angle} ms={ms} gold={group === "skool"} onStop={stop} />
            <div className="mt-7" aria-live="polite">
              {won === null ? (
                <button type="button" onClick={spin} disabled={spinning} className={main}>
                  {spinning ? "Girando…" : "Girar la ruleta"}
                </button>
              ) : (
                <>
                  <p className="rounded-2xl bg-white px-4 py-4 text-[19px] font-bold ring-1 ring-black/10">{list.length ? `Te ha tocado: ${labels[won]}` : "Aquí saldrá el premio que te toque"}</p>
                  <button type="button" onClick={back} className={`${main} mt-3`}>Probar otra vez</button>
                </>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="flex flex-wrap justify-center gap-x-5 px-6 pb-[max(1rem,env(safe-area-inset-bottom))] text-[16px] text-[#5b6070]">
        <a href={`${school}/legal/aviso`} className="inline-flex min-h-12 items-center hover:underline">Aviso legal</a>
        <a href={`${school}/legal/privacidad`} className="inline-flex min-h-12 items-center hover:underline">Privacidad</a>
      </footer>
    </div>
  );
}
