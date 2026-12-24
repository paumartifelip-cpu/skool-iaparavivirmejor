"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import EmailField, { useEmailCheck } from "@/components/auth/EmailField";
import { haptic, sounds } from "@/lib/core/fx";
import { onForm } from "@/lib/core/on-form";
import { BONUS, GIFTS, type Group, type Past, type Prize } from "@/lib/ruleta/prizes";
import { openGift } from "@/lib/ruleta/ruleta-actions";
import { confetti } from "./confetti";
import Opening from "./Opening";
import Tree from "./Tree";
import "./arbol.css";

const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
/** Texto que entra palabra a palabra, botando. */
const Words = ({ text }: { text: string }) =>
  text.split(" ").map((w, i) => (
    <Fragment key={i}>
      <span className="tr-word" style={nth(i)}>{w}</span>{" "}
    </Fragment>
  ));

const field =
  "min-h-[56px] w-full rounded-2xl bg-white px-5 py-3 text-[17px] text-[#14161f] placeholder-[#6b7080] outline-none transition focus:ring-4 focus:ring-[#f7d150]";
const main = "tr-press flex min-h-[58px] w-full items-center justify-center rounded-full bg-[#f7d150] px-6 text-[19px] font-extrabold text-[#14161f]";
const h1 = "text-balance text-[30px] font-extrabold leading-[1.08] tracking-[-0.03em] outline-none [overflow-wrap:anywhere] sm:text-[46px]";
const lead = "text-[17px] leading-snug text-[#dbe5ff] sm:text-[20px]";
const problem = "rounded-2xl bg-[#fdecec] px-4 py-3 text-[16px] font-semibold text-[#b91c1c]";

/** Cuánto árbol se ve encendido con cada regalo abierto: los regalos tapan la parte de abajo, así que el primero sube ya hasta la mitad. */
const LIT = [0, 0.45, 0.58, 0.71, 0.84, 1];
type View = "who" | "form" | "tree" | "prize";
const leftText = (n: number) => (n === 0 ? "Has abierto todos tus regalos" : n === 1 ? "Te queda 1 regalo" : `Te quedan ${n} regalos`);

export default function Arbol({ open, test, past, school }: { open: boolean; test: boolean; past: Past | null; school: string }) {
  const [group, setGroup] = useState<Group | null>(past?.group ?? null);
  const [view, setView] = useState<View>(past ? "tree" : "who");
  const [prizes, setPrizes] = useState<Prize[]>(past?.prizes ?? []);
  /** Las luces van detrás de los premios: se encienden al volver al árbol, para que se vea. */
  const [lights, setLights] = useState(past?.prizes.length ?? 0);
  const [shown, setShown] = useState<number | null>(null);
  /** El premio acaba de salir (y no es que lo esté mirando otra vez). */
  const [fresh, setFresh] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [web, setWeb] = useState("");
  const [error, setError] = useState("");
  const [nudge, setNudge] = useState<number | null>(null);
  const [opening, setOpening] = useState<{ gift: number; from: DOMRect; prize: Prize | null } | null>(null);
  const check = useEmailCheck(email);
  const title = useRef<HTMLHeadingElement>(null);
  const closed = !open && !test;
  const left = GIFTS - prizes.length;
  const prize = prizes.find((p) => p.gift === shown);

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

  // Al volver al árbol se enciende un trozo más; con el último regalo, fiesta
  useEffect(() => {
    if (view !== "tree" || lights === prizes.length) return;
    const t = setTimeout(() => {
      setLights(prizes.length);
      if (prizes.length > lights) sounds.shimmer();
      if (prizes.length === GIFTS) setTimeout(() => confetti("corners", 200), 900);
    }, 500);
    return () => clearTimeout(t);
  }, [view, lights, prizes.length]);

  // El árbol se mueve un poquito con el ratón: da profundidad
  const root = useRef<HTMLDivElement>(null);
  const tilt = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    root.current?.style.setProperty("--mx", String((e.clientX / innerWidth - 0.5).toFixed(3)));
  };

  const pick = (g: Group) => {
    sounds.select();
    haptic();
    setGroup(g);
    setView(closed ? "tree" : "form");
  };
  const reset = () => {
    setGroup(null);
    setView("who");
    setPrizes([]);
    setLights(0);
    setShown(null);
    setError("");
  };
  const save = () => {
    if (!name.trim()) return setError("Escribe tu nombre y apellido.");
    if (name.trim().split(/\s+/).length < 2) return setError("Falta tu apellido.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim().replace(/\s+/g, ""))) return setError("Revisa tu email: le falta algo (por ejemplo, la @ o el «.com»).");
    if (check.stop()) return setError("");
    setError("");
    sounds.select();
    setView("tree");
  };

  const touch = async (i: number) => {
    if (opening || !group) return;
    haptic();
    if (prizes.some((p) => p.gift === i)) {
      sounds.pop();
      setFresh(false);
      setShown(i);
      return setView("prize");
    }
    if (closed) {
      sounds.wrong();
      setNudge(i);
      setTimeout(() => setNudge(null), 600);
      return;
    }
    const el = document.querySelector(`[data-gift="${i}"]`);
    if (!el) return;
    sounds.select();
    setError("");
    setOpening({ gift: i, from: el.getBoundingClientRect(), prize: null });
    const seen = prizes.flatMap((p) => (p.story ? [p.story.num] : []));
    // El premio lo decide siempre el servidor
    const r = await openGift({ group, gift: i, name, email, web, test, seen, bonus: prizes.some((p) => p.bonus) }).catch(() => ({ error: "No se ha podido conectar. Vuelve a intentarlo." }));
    if ("error" in r) {
      setOpening(null);
      return setError(r.error);
    }
    setOpening((o) => o && { ...o, prize: r });
  };
  const opened = () => {
    const p = opening?.prize;
    if (!p) return;
    setPrizes((all) => (all.some((x) => x.gift === p.gift) ? all : [...all, p]));
    setShown(p.gift);
    setFresh(true);
    setView("prize");
    confetti("corners", p.bonus ? 200 : 110);
    setTimeout(() => setOpening(null), 600);
  };
  const back = () => {
    sounds.select();
    setView("tree");
  };

  return (
    <div ref={root} onPointerMove={tilt} data-view={view} data-done={view === "tree" && left === 0} className="tr-root relative flex min-h-svh flex-col overflow-clip bg-[#0b1430] text-white">
      <Tree lit={view === "who" || view === "form" ? 1 : LIT[lights]} prizes={prizes} gifts={view === "tree" || view === "prize"} busy={opening?.gift ?? null} nudge={nudge} onGift={touch} />
      {opening && <Opening key={opening.gift} {...opening} onDone={opened} />}

      {test && <p className="relative z-20 bg-[#f7d150] px-4 py-1.5 text-center text-[16px] font-bold text-[#14161f]">Prueba: no se guarda nada</p>}
      <header className="pointer-events-none relative z-10 flex items-center justify-between gap-3 px-4 pt-[max(.8rem,env(safe-area-inset-top))] sm:px-8">
        <span className="flex min-w-0 items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-[16px] font-bold text-[#14161f]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo-192.png" alt="" className="h-8 w-8 shrink-0 rounded-full" />
          Regalos de Pau
        </span>
        {(view === "form" || (view === "tree" && !prizes.length) || view === "prize") && (
          <button type="button" onClick={view === "prize" ? back : view === "tree" && !closed ? () => (setError(""), setView("form")) : reset} className="tr-press pointer-events-auto min-h-12 shrink-0 rounded-full bg-white px-5 text-[16px] font-bold text-[#14161f]">
            ‹ {view === "prize" ? "Árbol" : "Volver"}
          </button>
        )}
      </header>

      <main key={`${view}${view === "prize" ? shown : ""}`} className="tr-main relative z-10 mx-auto flex w-full flex-1 flex-col px-5">
        {view === "who" && (
          <div className="tr-panel">
            <h1 ref={title} tabIndex={-1} className={h1}><Words text="¿Ya estás en la academia de Pau en Skool?" /></h1>
            <p style={nth(4)} className={`tr-pop mt-2 ${lead}`}>Te van a caer <b className="text-white">{GIFTS} regalos</b> debajo del árbol.</p>
            <div className="mt-4 grid gap-3 sm:mt-7">
              <button type="button" onClick={() => pick("skool")} style={nth(6)} className="tr-pop tr-press tr-shine flex min-h-[88px] flex-col justify-center gap-0.5 rounded-[26px] bg-[#f7d150] px-6 py-3 text-left text-[#14161f] sm:min-h-[112px] sm:px-8">
                <span className="text-[23px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[28px]">Sí, ya estoy dentro</span>
                <span className="text-[17px] font-semibold">★ Te tocan premios mejores</span>
              </button>
              <button type="button" onClick={() => pick("nuevo")} style={nth(8)} className="tr-pop tr-press flex min-h-[88px] flex-col justify-center gap-0.5 rounded-[26px] bg-white px-6 py-3 text-left text-[#14161f] sm:min-h-[112px] sm:px-8">
                <span className="text-[23px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[28px]">Todavía no</span>
                <span className="text-[17px] font-semibold text-[#4a5163]">Regalos de bienvenida</span>
              </button>
            </div>
          </div>
        )}

        {view === "form" && group && (
          <form noValidate onSubmit={onForm(save)} className="tr-panel">
            <h1 ref={title} tabIndex={-1} className={h1}><Words text="¿Para quién son los regalos?" /></h1>
            <p style={nth(2)} className={`tr-pop mt-2 ${lead}`}>{group === "skool" ? "Pon el email que usas en Skool." : "Pon tu nombre y tu email."}</p>
            <div style={nth(4)} className="tr-pop mt-4 grid gap-3">
              <input name="name" aria-label="Nombre y apellido" placeholder="Nombre y apellido" autoComplete="name" maxLength={80} value={name} onChange={(e) => (setName(e.target.value), setError(""))} className={field} />
              <EmailField value={email} onChange={(v) => (setEmail(v), setError(""))} check={check} className={field} placeholder={group === "skool" ? "Tu email de Skool" : "Tu email"} light hint={false} />
            </div>
            {error && <p role="alert" className={`mt-3 ${problem}`}>{error}</p>}
            {/* Trampa para robots: invisible para las personas */}
            <input name="web" tabIndex={-1} autoComplete="off" aria-hidden value={web} onChange={(e) => setWeb(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" />
            <div style={nth(6)} className="tr-pop mt-4"><button className={main}>Ver mis regalos</button></div>
            {!test && (
              <p className="mt-3 text-[16px] leading-snug text-[#dbe5ff]">
                Guardamos tu nombre y tu email para darte los premios y contar tus regalos. <a href={`${school}/legal/privacidad`} className="underline">Privacidad</a>
              </p>
            )}
          </form>
        )}

        {view === "tree" && (
          <div className="mt-auto pb-[max(1rem,env(safe-area-inset-bottom))] text-center">
            <h1 ref={title} tabIndex={-1} style={nth(10)} className={`tr-pop ${error ? "sr-only" : ""} text-[24px] font-extrabold leading-tight tracking-[-0.02em] outline-none sm:text-[32px]`}>
              {closed ? "Abre muy pronto" : left === 0 ? "¡Feliz Navidad!" : prizes.length ? "Elige otro regalo" : "Toca un regalo"}
            </h1>
            <p role="status" className={`mt-0.5 text-[17px] font-semibold text-white ${error || (left === 0 && !test && group === "nuevo") ? "sr-only" : ""}`}>{closed ? "Los regalos ya están debajo del árbol" : leftText(left)}</p>
            {error && <p role="alert" className={`mx-auto mt-2 max-w-[440px] ${problem}`}>{error}</p>}
            {left === 0 && test && <button type="button" onClick={reset} className="pointer-events-auto mt-1 min-h-12 px-4 text-[17px] font-semibold underline underline-offset-4">Empezar la prueba otra vez</button>}
            {left === 0 && !test && group === "nuevo" && <a href={`${school}/unete`} className={`${main} pointer-events-auto mx-auto mt-3 max-w-[400px]`}>Conocer la escuela de Pau</a>}
          </div>
        )}

        {view === "prize" && prize && (
          <div className="mx-auto w-full max-w-[640px] pb-6 pt-6 sm:pt-10">
            <p style={nth(0)} className={`tr-pop text-center font-semibold ${lead}`}>{fresh ? "¡Te ha tocado!" : `Regalo ${prize.gift + 1}`}</p>
            <h1 ref={title} tabIndex={-1} className={`mt-1 text-center ${h1}`}><Words text={prize.bonus ? `¡${BONUS}!` : (prize.story?.title ?? "Un cuento de Pau")} /></h1>
            {prize.story && (
              <article style={nth(3)} className="tr-pop mt-5 rounded-[28px] bg-[#fffdf6] p-6 text-[17px] leading-[1.65] text-[#14161f] sm:p-9 sm:text-[19px]">
                <p>{prize.story.body}</p>
                {prize.story.ref && <p className="mt-4 text-[16px] text-[#5b6070]">Idea de: {prize.story.ref}</p>}
              </article>
            )}
            {prize.bonus && <p style={nth(3)} className="tr-pop mt-5 rounded-[28px] bg-white p-6 text-center text-[18px] font-semibold leading-snug text-[#14161f]">Tu nombre y tu email ya están en la lista de ganadores de Pau.</p>}
            <div className="tr-sticky sticky bottom-0 -mx-5 mt-4 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5">
              <button type="button" onClick={back} className={`${main} tr-shine`}>{left ? "Abrir otro regalo" : "Ver mi árbol encendido"}</button>
            </div>
          </div>
        )}
      </main>

      {(view === "who" || view === "form") && (
        <footer className="tr-foot relative z-10 flex flex-wrap gap-x-5 px-5 pb-[max(.4rem,env(safe-area-inset-bottom))] text-[16px] text-[#dbe5ff]">
          <a href={`${school}/legal/aviso`} className="inline-flex min-h-12 items-center hover:underline">Aviso legal</a>
          <a href={`${school}/legal/privacidad`} className="inline-flex min-h-12 items-center hover:underline">Privacidad</a>
        </footer>
      )}
    </div>
  );
}
