"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import EmailField, { useEmailCheck } from "@/components/auth/EmailField";
import VideoPlayer from "@/components/courses/VideoPlayer";
import { haptic, sounds } from "@/lib/core/fx";
import { onForm } from "@/lib/core/on-form";
import { BETA, BONUS, CALL, dayOf, DEAL, GIFTS, giftToday, PASS, type Group, type Past, type Prize } from "@/lib/ruleta/prizes";
import { openGift } from "@/lib/ruleta/ruleta-actions";
import { confetti } from "./confetti";
import { climb, fly, sparks } from "./magic";
import { wipe } from "./motion";
import Guide from "./Guide";
import Opening from "./Opening";
import Pasos from "./Pasos";
import Ticket from "./Ticket";
import Tree, { LIGHTS_ORDER } from "./Tree";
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

/** Una luz por regalo abierto. Con el del 31 se enciende todo, aunque falte algún día. */
const lightsOf = (prizes: Prize[]) => (prizes.some((p) => p.gift === GIFTS - 1) ? GIFTS : prizes.length);

/** Por dónde va la prueba, en este navegador: al volver sigue igual, como en la de verdad (que lo guarda en el servidor). */
const TEST_KEY = "arbol-prueba";

type View = "who" | "form" | "tree" | "prize";

/** now: qué regalo toca hoy (giftToday, lo dice el servidor). La prueba empieza el 25 y pasa de día con un botón. */
export default function Arbol({ open, now, test, forget, past, school }: { open: boolean; now: number; test: boolean; forget: boolean; past: Past | null; school: string }) {
  const [group, setGroup] = useState<Group | null>(past?.group ?? null);
  const [view, setView] = useState<View>(past ? "tree" : "who");
  const [prizes, setPrizes] = useState<Prize[]>(past?.prizes ?? []);
  /** Las luces van detrás de los premios: se encienden al volver al árbol, para que se vea. */
  const [lights, setLights] = useState(() => lightsOf(past?.prizes ?? []));
  const [shown, setShown] = useState<number | null>(null);
  /** El premio acaba de salir (y no es que lo esté mirando otra vez). */
  const [fresh, setFresh] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [nudge, setNudge] = useState<number | null>(null);
  const [opening, setOpening] = useState<{ gift: number; from: DOMRect; prize: Prize | null } | null>(null);
  const [testDay, setTestDay] = useState(0);
  const today = test ? testDay : now;
  const check = useEmailCheck(email);
  const title = useRef<HTMLHeadingElement>(null);
  const over = !test && today >= GIFTS;
  const closed = !test && (!open || today < 0 || (over && !past));
  const target = lightsOf(prizes);
  /** Por hoy ya está: ha abierto el suyo . */
  const rest = over || prizes.some((p) => p.gift === today);
  const prize = prizes.find((p) => p.gift === shown);
  /** Lo que se abre fuera: la guía o la invitación del pase. */
  const link = prize?.story?.guide || (prize?.story?.num === PASS && prize.story.pass);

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

  // Al volver al árbol, una luz sale del regalo y vuela a encender algo del salón. Con el del 31 sube por el árbol, se enciende entero y hay fiesta
  const party = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => party.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (view !== "tree" || lights === target) return;
    const n = target;
    const t = setTimeout(() => {
      if (n < lights) return setLights(n);
      sounds.shimmer();
      const tree = document.querySelector(".tr-tree")?.getBoundingClientRect();
      const from = document.querySelector(`[data-gift="${shown}"]`)?.getBoundingClientRect();
      if (!tree || !from) return setLights(n);
      const start = { x: from.left + from.width / 2, y: from.top + from.height * 0.4 };
      if (n < GIFTS) {
        const what = LIGHTS_ORDER[matchMedia("(min-aspect-ratio: 1/1)").matches ? "wide" : "tall"][n - 1];
        const r = document.querySelector(`[data-light="${what}"]`)?.getBoundingClientRect();
        // Si queda fuera de la pantalla, hasta el borde
        const to = { x: Math.max(24, Math.min(innerWidth - 24, r?.left ?? 0)), y: Math.max(24, r?.top ?? 0) };
        return fly(start, to, 1, () => {
          setLights(n);
          sparks(to, 60, { speed: 340, g: 160, life: 1.1, size: 13 });
          sounds.done();
          haptic(20);
        });
      }
      setLights(n);
      climb(tree, start, tree.top + tree.height * 0.07, 1.7, (at) => {
        sparks(at, 130, { speed: 560, g: 240, life: 1.8, size: 17 });
        sounds.legendary();
        haptic([30, 50, 30, 50, 90]);
        confetti("corners", 180);
        party.current = [350, 750, 1150, 1600, 2050].map((ms, i) =>
          setTimeout(() => sparks({ x: innerWidth * [0.2, 0.8, 0.35, 0.68, 0.5][i], y: innerHeight * [0.24, 0.2, 0.36, 0.34, 0.16][i] }, 60, { speed: 420, g: 260, life: 1.5, size: 13, tint: i % 3 }), ms),
        );
      });
    }, 550);
    return () => clearTimeout(t);
  }, [view, lights, target, shown]);

  // Quien se deja la página abierta y vuelve al día siguiente ve el regalo nuevo
  useEffect(() => {
    const day = giftToday();
    const on = () => !document.hidden && !test && giftToday() !== day && location.reload();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [test]);

  // La primera pantalla se enciende sola, de abajo arriba
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAwake(true), 250);
    return () => clearTimeout(t);
  }, []);

  // Mientras está cerrado, quien entra en prueba sigue en prueba en la dirección normal (TEST_COOKIE en spin.ts)
  useEffect(() => {
    if (!open && (test || forget)) document.cookie = `arbol-prueba=${forget ? 0 : 1}; path=/; max-age=${forget ? 0 : 2592000}; samesite=lax`;
  }, [open, test, forget]);

  const loaded = useRef(false);
  useEffect(() => {
    if (!test) return;
    const t = setTimeout(() => {
      loaded.current = true;
      try {
        const s = JSON.parse(localStorage.getItem(TEST_KEY) ?? "null");
        if (!s?.group || !Array.isArray(s.prizes)) return;
        setGroup(s.group);
        setName(s.name);
        setEmail(s.email);
        setPrizes(s.prizes);
        setLights(lightsOf(s.prizes));
        setTestDay(s.day);
        setView("tree");
      } catch {}
    }, 0);
    return () => clearTimeout(t);
  }, [test]);
  useEffect(() => {
    if (!test || !loaded.current) return;
    try {
      if (!group) localStorage.removeItem(TEST_KEY);
      else if (prizes.length) localStorage.setItem(TEST_KEY, JSON.stringify({ group, name, email, prizes, day: testDay }));
    } catch {}
  }, [test, group, name, email, prizes, testDay]);

  // Las piezas que salen de golpe al abrir, ya bajadas de antes
  useEffect(() => {
    if (view !== "form" && view !== "tree") return;
    for (const f of ["libro", "moneda", "papel"]) new Image().src = `/arbol/${f}.webp`;
  }, [view]);

  // El árbol se mueve un poquito con el ratón: da profundidad
  const root = useRef<HTMLDivElement>(null);
  const tilt = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    root.current?.style.setProperty("--mx", String((e.clientX / innerWidth - 0.5).toFixed(3)));
  };

  const pick = (g: Group) => {
    sounds.select();
    haptic();
    wipe("barras", () => {
      setGroup(g);
      setView(closed ? "tree" : "form");
    });
  };
  const reset = () => {
    setGroup(null);
    setView("who");
    setPrizes([]);
    setTestDay(0);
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
    wipe("ola", () => setView("tree"), ["#f7d150", "#5db8ea", "#2853b0"]);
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
    const no = closed ? (over ? "Los regalos se acabaron el 31 de diciembre." : "Todavía no se pueden abrir. ¡Vuelve muy pronto!") : i === today ? "" : i < today ? `El regalo del ${dayOf(i)} ya pasó: cada uno se abre solo en su día.` : i === today + 1 ? "Este se abre mañana. ¡Vuelve a por él!" : `Este se abre el día ${dayOf(i)}. ¡Vuelve a por él!`;
    if (no) {
      sounds.wrong();
      setNudge(i);
      setTimeout(() => setNudge(null), 600);
      return setError(no);
    }
    const el = document.querySelector(`[data-gift="${i}"]`);
    if (!el) return;
    sounds.select();
    setError("");
    setOpening({ gift: i, from: el.getBoundingClientRect(), prize: null });
    const seen = prizes.flatMap((p) => (p.story ? [p.story.num] : []));
    // El premio lo decide siempre el servidor
    const r = await openGift({ group, gift: i, name, email, test, seen, bonus: prizes.some((p) => p.bonus) }).catch(() => ({ error: "No se ha podido conectar. Vuelve a intentarlo." }));
    if ("error" in r) {
      setOpening(null);
      return setError(r.error);
    }
    if (r.story?.video) new Image().src = `https://i.ytimg.com/vi/${r.story.video}/hqdefault.jpg`;
    setOpening((o) => o && { ...o, prize: r });
  };
  const opened = () => {
    const p = opening?.prize;
    if (!p) return;
    setPrizes((all) => (all.some((x) => x.gift === p.gift) ? all : [...all, p]));
    setShown(p.gift);
    setFresh(true);
    setView("prize");
    if (p.bonus) confetti("corners", 200);
    setTimeout(() => setOpening(null), 600);
  };
  const back = () => {
    sounds.select();
    wipe(prizes.length % 2 ? "ola" : "barras", () => setView("tree"), ["#cf5a2a", "#f7d150", "#2853b0"]);
  };

  const last = today === GIFTS - 1;
  const sign = over
    ? ["Se acabaron los regalos", past ? "Toca uno para volver a verlo" : "¡Feliz Año Nuevo!"]
    : closed
      ? ["Abre muy pronto", "Un regalo cada día, hasta el 31"]
      : !rest
        ? [`Hoy, el regalo del ${dayOf(today)}`, last ? "Es el último: enciende el árbol" : "Tócalo para abrirlo"]
        : last ? ["¡Feliz Año Nuevo!", "Toca un regalo para volver a verlo"] : ["¡Hasta mañana!", `Mañana se abre el regalo del ${dayOf(today + 1)}`];

  return (
    <div ref={root} onPointerMove={tilt} data-view={view} data-one={!closed} data-done={view === "tree" && rest} className="tr-root relative flex min-h-svh flex-col overflow-clip bg-[#0b1430] text-white">
      <Tree today={closed ? -1 : today} lights={view === "who" || view === "form" ? (awake ? GIFTS : 0) : lights} prizes={prizes} gifts={view === "tree" || view === "prize"} busy={opening?.gift ?? null} nudge={nudge} onGift={touch} />
      {opening && <Opening key={opening.gift} {...opening} quick={prizes.length > 0} first={(name.trim() || past?.first || "").split(" ")[0]} onDone={opened} />}

      {test && <p className="relative z-20 bg-[#f7d150] px-4 py-1.5 text-center text-[16px] font-bold text-[#14161f]">Prueba: día {dayOf(today)}</p>}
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
            <p style={nth(4)} className={`tr-pop mt-2 ${lead}`}>Un regalo <b className="text-white">cada día</b>, hasta el 31.</p>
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
            <div style={nth(6)} className="tr-pop mt-4"><button className={main}>Ver mis regalos</button></div>
            {!test && (
              <p className="mt-3 text-[16px] leading-snug text-[#dbe5ff]">
                Guardamos tu nombre y tu email para darte los premios y contar tus regalos. <a href={`${school}/legal/privacidad`} className="underline">Privacidad</a>
              </p>
            )}
          </form>
        )}

        {view === "tree" && (
          <div className="tr-bottom mt-auto flex flex-col items-center gap-2 pb-[max(.8rem,env(safe-area-inset-bottom))] text-center">
            <div style={nth(16)} className={`tr-pop ${error ? "sr-only" : "tr-sign"}`}>
              <h1 ref={title} tabIndex={-1} className="text-[21px] font-extrabold leading-tight tracking-[-0.02em] outline-none sm:text-[26px]">
                {sign[0]}
              </h1>
              <p role="status" className="text-[16px] font-semibold leading-snug text-[#4a5163] sm:text-[17px]">{sign[1]}</p>
            </div>
            {error && <p key={`${error}${nudge}`} role="alert" className={`tr-pop max-w-[440px] ${problem}`}>{error}</p>}
            {rest && test && <button type="button" onClick={() => (last ? reset() : (setError(""), setTestDay(today + 1)))} className="tr-press min-h-12 rounded-full bg-[#f7d150] px-6 text-[17px] font-bold text-[#14161f]">{last ? "Empezar la prueba otra vez" : `Prueba: pasar al día ${dayOf(today + 1)}`}</button>}
            {rest && !test && !closed && group === "nuevo" && <a href={`${school}/por-dentro`} className={`${main} max-w-[400px]`}>Ver la escuela de Pau por dentro</a>}
          </div>
        )}

        {view === "prize" && prize && (
          <div className="mx-auto w-full max-w-[660px] pb-2 pt-5 sm:pt-8">
            <article className="tr-sheet">
              <p style={nth(1)} className="tr-pop text-center text-[17px] font-bold text-[#a3271f]">{fresh ? "¡Te ha tocado!" : `Regalo del ${dayOf(prize.gift)}`}</p>
              <h1 ref={title} tabIndex={-1} className={`mt-1 text-center ${h1}`}><Words text={prize.bonus ? `¡${BONUS}!` : (prize.story?.title ?? "Un cuento de Pau")} /></h1>
              <div aria-hidden style={nth(3)} className="tr-pop tr-rule">★</div>
              {prize.story?.video && (
                <div style={nth(4)} className="tr-pop">
                  <VideoPlayer url={`https://www.youtube.com/watch?v=${prize.story.video}`} />
                  <p className="mt-4 text-center text-[17px] font-semibold">Un vídeo de Pau. Dale al play.</p>
                </div>
              )}
              {prize.story?.pass !== undefined && (
                <div>
                  <Ticket still kind={prize.story.num} />
                  {prize.story.num === DEAL ? (
                    <Pasos code={prize.story.pass} until={prize.story.until ?? ""} test={test} school={school} />
                  ) : (
                    <>
                      <p style={nth(5)} className="tr-pop mt-6 text-center text-[19px] font-bold leading-snug">{prize.story.num === BETA ? "Te lo has ganado por venir día tras día." : "Hay poquísimos y este es tuyo."}</p>
                      <p style={nth(6)} className="tr-pop mt-1 text-center text-[17px] leading-snug text-[#4a5163]">{prize.story.num === CALL ? "Pau te escribirá a tu email para elegir el día y la hora." : prize.story.num === BETA ? "Vas a probar la nueva escuela de IA. Pau te mandará tu entrada al email que has puesto aquí." : "Entras 7 días a todos los cursos. Sin tarjeta."}</p>
                      {!prize.story.pass && prize.story.num === PASS && (
                        <p style={nth(7)} className="tr-pop mt-5 rounded-2xl text-center bg-[#eef2fb] px-4 py-3 text-[16px] font-semibold">{test ? "Aquí irá el botón «Empezar mis 7 días». En la prueba no se da el enlace." : "Escribe a Pau y te da tu invitación."}</p>
                      )}
                    </>
                  )}
                </div>
              )}
              {prize.story?.guide && (
                <div style={nth(4)} className="tr-pop text-center">
                  <Guide still title={prize.story.title} />
                  <p className="mt-5 text-[18px] font-semibold leading-snug">Una guía de Pau en PDF, paso a paso. Es tuya para siempre.</p>
                </div>
              )}
              {prize.story && !prize.story.video && !prize.story.guide && prize.story.pass === undefined && (
                <div style={nth(4)} className="tr-pop text-[17px] leading-[1.65] sm:text-[19px]">
                  <p className="tr-drop">{prize.story.body}</p>
                  {prize.story.ref && <p className="mt-4 text-[16px] text-[#5b6070]">Idea de: {prize.story.ref}</p>}
                </div>
              )}
              {prize.bonus && (
                <>
                  <div aria-hidden className="op-coin tr-coin">{BONUS}</div>
                  <p style={nth(5)} className="tr-pop mt-5 text-center text-[18px] font-semibold leading-snug">Tu nombre y tu email ya están en la lista de ganadores de Pau.</p>
                </>
              )}
            </article>
            <div className="tr-sticky sticky bottom-0 -mx-5 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
              {link && (
                <a href={link} target="_blank" rel="noopener noreferrer" className={`${main} tr-shine mb-3`}>{prize.story?.guide ? "Abrir mi guía" : "Empezar mis 7 días"}</a>
              )}
              <button type="button" onClick={back} className={link ? "tr-press min-h-[52px] w-full rounded-full bg-white px-6 text-[17px] font-bold text-[#14161f]" : `${main} tr-shine`}>{!fresh ? "Volver al árbol" : target < GIFTS ? "Encender una luz" : "Encender el árbol"}</button>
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
