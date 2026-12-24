"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import EmailField, { useEmailCheck } from "@/components/auth/EmailField";
import { haptic, sounds } from "@/lib/core/fx";
import { onForm } from "@/lib/core/on-form";
import { BONUS, SLICES, SPINS, type Group, type Past, type Prize, type SpinResult } from "@/lib/ruleta/prizes";
import { spinWheel } from "@/lib/ruleta/ruleta-actions";
import { confetti } from "./confetti";
import Reveal from "./Reveal";
import Wheel, { sliceColor, type WheelHandle } from "./Wheel";
import "./ruleta.css";

const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
/** Texto que entra palabra a palabra, botando. */
const Words = ({ text }: { text: string }) =>
  text.split(" ").map((w, i) => (
    <Fragment key={i}>
      <span className="rl-word" style={nth(i)}>{w}</span>{" "}
    </Fragment>
  ));

const field =
  "min-h-[56px] w-full rounded-2xl bg-white px-5 py-3 text-[17px] text-[#14161f] placeholder-[#6b7080] outline-none transition focus:ring-4 focus:ring-[#f7d150]";
const main = "rl-press flex min-h-[58px] w-full items-center justify-center rounded-full bg-[#f7d150] px-6 text-[19px] font-extrabold text-[#14161f]";
const h1 = "text-balance text-center text-[30px] font-extrabold leading-[1.08] tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-[44px]";
const lead = "text-center text-[17px] leading-snug text-[#c9d6f7] sm:text-[20px]";

type View = "who" | "form" | "wheel" | "prize";

export default function Ruleta({ open, test, past, school }: { open: boolean; test: boolean; past: Past | null; school: string }) {
  const [group, setGroup] = useState<Group | null>(past?.group ?? null);
  const [view, setView] = useState<View>(!past ? "who" : past.left ? "wheel" : "prize");
  const [prizes, setPrizes] = useState<Prize[]>(past?.prizes ?? []);
  const [left, setLeft] = useState(past?.left ?? SPINS);
  const [shown, setShown] = useState(Math.max(0, (past?.prizes.length ?? 0) - 1));
  /** El premio acaba de salir (y no es que lo esté mirando otra vez). */
  const [fresh, setFresh] = useState(false);
  const [name, setName] = useState(past?.first ?? "");
  const [email, setEmail] = useState("");
  const [web, setWeb] = useState("");
  const [error, setError] = useState("");
  const [spinning, setSpinning] = useState(false);
  /** Ya ha parado: la casilla ganadora, y después la revelación a pantalla completa. */
  const [landed, setLanded] = useState<SpinResult | null>(null);
  const [show, setShow] = useState<"no" | "in" | "out">("no");
  const check = useEmailCheck(email);
  const wheel = useRef<WheelHandle>(null);
  const disc = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, fn: () => void) => void timers.current.push(setTimeout(fn, ms));
  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clear, []);

  // Al cambiar de pantalla: arriba del todo y el lector de pantalla lee el título nuevo
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [view, shown]);

  const closed = !open && !test;
  const labels = SLICES[group ?? "skool"];

  const pick = (g: Group) => {
    sounds.select();
    haptic();
    setGroup(g);
    setView(closed ? "wheel" : "form");
  };
  const reset = () => {
    clear();
    setGroup(null);
    setView("who");
    setPrizes([]);
    setLeft(SPINS);
    setError("");
    setLanded(null);
    setShow("no");
    wheel.current?.cancel();
  };
  const save = () => {
    if (!name.trim()) return setError("Escribe tu nombre y apellido.");
    if (name.trim().split(/\s+/).length < 2) return setError("Falta tu apellido.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim().replace(/\s+/g, ""))) return setError("Revisa tu email: le falta algo (por ejemplo, la @ o el «.com»).");
    if (check.stop()) return setError("");
    setError("");
    sounds.select();
    setView("wheel");
  };

  // El premio lo decide el servidor; la ruleta solo va a parar a esa casilla.
  const spin = async () => {
    if (spinning || !group || !left) return;
    setSpinning(true);
    setError("");
    haptic();
    sounds.select();
    wheel.current?.start();
    const seen = prizes.flatMap((p) => (p.story ? [p.story.num] : []));
    const r = await spinWheel({ group, name, email, web, test, seen, bonus: prizes.some((p) => p.bonus) }).catch(() => ({ error: "No se ha podido conectar. Vuelve a intentarlo." }));
    if ("error" in r) {
      wheel.current?.cancel();
      setSpinning(false);
      return setError(r.error);
    }
    wheel.current?.land(r.slot, () => stop(r));
  };
  const stop = (r: SpinResult) => {
    setLanded(r);
    haptic([20, 40, 60]);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return later(700, () => finish(r));
    if (r.prize.bonus) sounds.legendary();
    else sounds.fanfare();
    const b = disc.current?.getBoundingClientRect();
    confetti(b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : "corners", 110);
    later(1150, () => setShow("in"));
    later(r.prize.bonus ? 3500 : 3750, () => finish(r));
  };
  /** Se ve el premio (al acabar la revelación, o antes si la persona toca la pantalla). */
  const finish = (r: SpinResult) => {
    clear();
    setPrizes([...prizes, r.prize]);
    setShown(prizes.length);
    setLeft(r.left);
    setFresh(true);
    setView("prize");
    setSpinning(false);
    setLanded(null);
    wheel.current?.cancel();
    setShow((x) => (x === "in" ? "out" : "no"));
    confetti("corners", r.prize.bonus ? 220 : 130);
    later(650, () => setShow("no"));
  };
  const again = () => {
    sounds.select();
    setFresh(false);
    setView("wheel");
  };

  const prize = prizes[shown];
  return (
    <div data-view={view} data-spin={spinning} className="rl-root relative flex min-h-screen flex-col overflow-clip bg-[#0b1740] text-white">
      <div aria-hidden className="rl-sky"><div className="rl-rays" /><div className="rl-vignette" /></div>
      {show !== "no" && landedOrLast(landed, prize) && (
        <Reveal bonus={landedOrLast(landed, prize)!.bonus} color={landed ? sliceColor(labels, landed.slot) : null} leaving={show === "out"} onSkip={() => show === "in" && landed && finish(landed)} />
      )}
      {test && <p className="relative z-20 bg-[#f7d150] px-4 py-2 text-center text-[16px] font-bold text-[#14161f]">Prueba: no se guarda nada</p>}

      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 px-4 sm:px-8" style={{ paddingTop: test ? "3.4rem" : "max(.9rem,env(safe-area-inset-top))" }}>
        <span className="flex min-w-0 items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-[16px] font-bold text-[#14161f]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo-192.png" alt="" className="h-8 w-8 shrink-0 rounded-full" />
          La ruleta de Pau
        </span>
        {group && !spinning && !prizes.length && view !== "prize" && (
          <button type="button" onClick={reset} className="rl-press min-h-12 shrink-0 rounded-full bg-white px-5 text-[16px] font-bold text-[#14161f]">
            ‹ Volver
          </button>
        )}
      </header>

      {/* La misma ruleta en todas las pantallas: asoma por arriba y baja al centro cuando toca girar */}
      <div className="rl-hero" style={test ? ({ "--top": "7.2rem" } as React.CSSProperties) : undefined}>
        <div ref={disc} className="rl-place">
          <Wheel ref={wheel} labels={labels} gold={group !== "nuevo"} state={landed ? "win" : spinning ? "spin" : "idle"} won={landed?.slot ?? null} />
        </div>
      </div>

      <main key={`${view}${view === "prize" ? shown : ""}`} className={`relative mx-auto flex w-full flex-1 flex-col px-5 pb-4 ${view === "who" ? "max-w-[860px]" : view === "prize" ? "max-w-[640px]" : "max-w-[460px]"}`}>
        {view === "who" && (
          <>
            <h1 ref={title} tabIndex={-1} style={{ outline: "none" }} className={h1}>
              <Words text="¿Ya estás en la academia de Pau en Skool?" />
            </h1>
            <p style={nth(4)} className={`rl-pop mt-2.5 ${lead}`}>
              Tienes <b className="text-white">{SPINS} tiradas</b> y siempre toca algo.
            </p>
            <div className="mt-5 grid gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-5">
              <button type="button" onClick={() => pick("skool")} style={nth(6)} className="rl-pop rl-press rl-shine flex min-h-[104px] flex-col justify-center gap-1 rounded-[28px] bg-[#f7d150] px-6 py-4 text-left text-[#14161f] sm:min-h-[150px] sm:px-8">
                <span className="text-[24px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[30px]">Sí, ya estoy dentro</span>
                <span className="text-[17px] font-semibold">★ Te tocan premios mejores</span>
              </button>
              <button type="button" onClick={() => pick("nuevo")} style={nth(8)} className="rl-pop rl-press flex min-h-[104px] flex-col justify-center gap-1 rounded-[28px] bg-white px-6 py-4 text-left text-[#14161f] sm:min-h-[150px] sm:px-8">
                <span className="text-[24px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[30px]">Todavía no</span>
                <span className="text-[17px] font-semibold text-[#4a5163]">Premios de bienvenida</span>
              </button>
            </div>
          </>
        )}

        {view === "form" && group && (
          <form noValidate onSubmit={onForm(save)}>
            <h1 ref={title} tabIndex={-1} style={{ outline: "none" }} className={h1}><Words text="¿Quién va a girar?" /></h1>
            <p style={nth(2)} className={`rl-pop mt-2 ${lead}`}>{group === "skool" ? "Pon el email que usas en Skool." : "Pon tu nombre y tu email."}</p>
            <div style={nth(4)} className="rl-pop mt-5 grid gap-3">
              <input name="name" aria-label="Nombre y apellido" placeholder="Nombre y apellido" autoComplete="name" maxLength={80} value={name} onChange={(e) => (setName(e.target.value), setError(""))} className={field} />
              <EmailField value={email} onChange={(v) => (setEmail(v), setError(""))} check={check} className={field} placeholder={group === "skool" ? "Tu email de Skool" : "Tu email"} light hint={false} />
            </div>
            {error && <p role="alert" className="mt-3 rounded-2xl bg-[#fdecec] px-4 py-3 text-[16px] font-semibold text-[#b91c1c]">{error}</p>}
            {/* Trampa para robots: invisible para las personas */}
            <input name="web" tabIndex={-1} autoComplete="off" aria-hidden value={web} onChange={(e) => setWeb(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" />
            <div style={nth(6)} className="rl-pop mt-4"><button className={main}>Ir a mi ruleta</button></div>
            {!test && (
              <p className="mt-3 text-center text-[16px] leading-snug text-[#c9d6f7]">
                Guardamos tu nombre y tu email para darte los premios y contar tus tiradas. <a href={`${school}/legal/privacidad`} className="underline">Privacidad</a>
              </p>
            )}
          </form>
        )}

        {view === "wheel" && group && (
          <div className="text-center">
            <h1 ref={title} tabIndex={-1} style={{ outline: "none" }} className="sr-only">{group === "skool" ? "Tu ruleta de alumno" : "Tu ruleta de bienvenida"}</h1>
            {closed ? (
              <p style={nth(3)} className="rl-pop rounded-[24px] bg-white px-5 py-5 text-[19px] font-extrabold text-[#14161f]">Abre muy pronto</p>
            ) : (
              <>
                <div style={nth(3)} className="rl-pop"><Tokens left={spinning ? left - 1 : left} /></div>
                <div className="rl-pop relative mt-4" style={nth(5)}>
                  <div className="rl-fade">
                    <button type="button" onClick={spin} disabled={spinning} className={`${main} rl-shine ${spinning ? "" : "rl-beat"}`}>¡Girar!</button>
                  </div>
                  <p role="status" className="pointer-events-none absolute inset-0 grid place-items-center text-[28px] font-extrabold tracking-[-0.02em]">{landed ? "¡Premio!" : spinning ? "Girando…" : ""}</p>
                </div>
                {error && <p role="alert" className="mt-3 rounded-2xl bg-[#fdecec] px-4 py-3 text-[16px] font-semibold text-[#b91c1c]">{error}</p>}
                {prizes.length > 0 && (
                  <button type="button" onClick={() => setView("prize")} className="rl-fade mt-2 min-h-12 px-4 text-[17px] font-semibold text-white underline underline-offset-4">Ver mis premios ({prizes.length})</button>
                )}
              </>
            )}
          </div>
        )}

        {view === "prize" && prize && (
          <div>
            <p style={nth(0)} className={`rl-pop ${lead} font-semibold`}>{fresh ? "¡Te ha tocado!" : `Premio ${shown + 1} de ${prizes.length}`}</p>
            <h1 ref={title} tabIndex={-1} style={{ outline: "none" }} className={`mt-1 ${h1}`}>
              <Words text={prize.bonus ? `¡${BONUS}!` : (prize.story?.title ?? "Un cuento de Pau")} />
            </h1>
            {prize.story && (
              <article style={nth(3)} className="rl-pop mt-5 rounded-[28px] bg-[#fffdf6] p-6 text-[17px] leading-[1.65] text-[#14161f] sm:p-9 sm:text-[19px]">
                <p>{prize.story.body}</p>
                {prize.story.ref && <p className="mt-4 text-[16px] text-[#5b6070]">Idea de: {prize.story.ref}</p>}
              </article>
            )}
            {prize.bonus && <p style={nth(3)} className="rl-pop mt-5 rounded-[28px] bg-white p-6 text-center text-[18px] font-semibold leading-snug text-[#14161f]">Tu nombre y tu email ya están en la lista de ganadores de Pau.</p>}

            <div style={nth(5)} className="rl-pop mt-6">
              <Tokens left={left} />
              {left > 0 && <button type="button" onClick={again} className={`${main} rl-shine mt-4`}>Girar otra vez</button>}
              {left === 0 && group === "nuevo" && <a href={`${school}/unete`} className={`${main} mt-4`}>Conocer la escuela de Pau</a>}
              {left === 0 && test && <button type="button" onClick={reset} className={`${main} mt-4`}>Empezar la prueba otra vez</button>}
            </div>

            {prizes.length > 1 && (
              <section className="mt-7">
                <h2 className="text-[20px] font-extrabold">Tus premios</h2>
                <ul className="mt-2 divide-y divide-white/15">
                  {prizes.map((p, i) => (
                    <li key={i}>
                      <button type="button" aria-current={i === shown} onClick={() => (setFresh(false), setShown(i))} className="flex min-h-[54px] w-full items-center gap-3 py-2 text-left text-[17px] font-semibold">
                        <span aria-hidden className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[16px] font-extrabold ${i === shown ? "bg-[#f7d150] text-[#14161f]" : "ring-2 ring-white/50"}`}>{i === shown ? "✓" : i + 1}</span>
                        {p.bonus ? `★ ${BONUS}` : p.story?.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </main>

      <footer className="rl-fade relative flex flex-wrap justify-center gap-x-5 px-6 pb-[max(.5rem,env(safe-area-inset-bottom))] text-[16px] text-[#c9d6f7]">
        <a href={`${school}/legal/aviso`} className="inline-flex min-h-12 items-center hover:underline">Aviso legal</a>
        <a href={`${school}/legal/privacidad`} className="inline-flex min-h-12 items-center hover:underline">Privacidad</a>
      </footer>
    </div>
  );
}

const landedOrLast = (landed: SpinResult | null, last: Prize | undefined): Prize | null => landed?.prize ?? last ?? null;

/** Las tiradas: fichas llenas las que quedan, huecas las gastadas (se distinguen por la forma, no solo por el color). */
function Tokens({ left }: { left: number }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div aria-hidden className="flex gap-2.5">
        {Array.from({ length: SPINS }, (_, i) => (
          <span key={i} data-on={i < left} className="rl-token">{i < left ? "★" : ""}</span>
        ))}
      </div>
      <p className="text-[17px] font-semibold">{left === 0 ? "No te quedan tiradas" : left === 1 ? "Te queda 1 tirada" : `Te quedan ${left} tiradas`}</p>
    </div>
  );
}
