"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import EmailField, { useEmailCheck } from "@/components/auth/EmailField";
import { haptic, sounds } from "@/lib/core/fx";
import { onForm } from "@/lib/core/on-form";
import { store } from "@/lib/core/store";
import { BIGS, canOpen, dayOf, GIFTS, LATE_DAY, type Group, type Opened, type Past, type Prize } from "@/lib/ruleta/prizes";
import { checkName, openGift } from "@/lib/ruleta/ruleta-actions";
import { confetti } from "./confetti";
import { climb, fly, sparks } from "./magic";
import Fiesta from "./Fiesta";
import { wipe } from "./motion";
import Opening from "./Opening";
import Premio, { h1, main, Words } from "./Premio";
import Tree, { LIGHTS_ORDER } from "./Tree";
import "./arbol.css";

const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
const field =
  "min-h-[56px] w-full rounded-2xl bg-white px-5 py-3 text-[17px] text-[#14161f] placeholder-[#6b7080] outline-none transition focus:ring-4 focus:ring-[#f7d150]";
const lead = "text-[17px] leading-snug text-[#dbe5ff] sm:text-[20px]";
const problem = "rounded-2xl bg-[#fdecec] px-4 py-3 text-[16px] font-semibold text-[#b91c1c]";

/** Una luz por regalo abierto. Con el del 31 se enciende todo, aunque falte algún día. */
const lightsOf = (prizes: Prize[]) => (prizes.some((p) => p.gift === GIFTS - 1) ? GIFTS : prizes.length);

/** Por dónde va la prueba, en este navegador: al volver sigue igual, como en la de verdad (que lo guarda en el servidor). */
const TEST_KEY = "arbol-prueba-2";

type View = "who" | "form" | "tree" | "prize";

/** Cómo se llama este navegador (OpenInput.key). Se inventa antes de abrir y se queda guardado: aunque se corte la conexión justo al abrir, el premio sigue siendo suyo. */
let browserId = "";
function browserKey() {
  browserId ||= store.get("arbol-id") ?? "";
  if (!browserId) {
    const h = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    browserId = h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
    store.set("arbol-id", browserId);
  }
  return browserId;
}
/** Si falla la conexión, lo vuelve a intentar solo (en ms). Repetir no gasta nada: el servidor da siempre el mismo premio. */
const RETRY = [1200, 3500];
/** Pasado este rato sin respuesta, se deja de saltar y se avisa (en ms). */
const GIVE_UP = 25000;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** La hora que será «at» donde está la persona («17:00»); vacía si allí también es medianoche, como en España. */
const hourThere = (at: number) => {
  const h = new Intl.DateTimeFormat("es", { hour: "numeric", minute: "2-digit", hourCycle: "h23" }).format(at);
  return /^0+:00$/.test(h) ? "" : h;
};
const never = () => () => {};

/** now: qué regalo toca hoy (giftToday, lo dice el servidor). next: cuándo se abre el siguiente y cuántos ms faltaban al cargar. La prueba empieza el 25 y pasa de día con un botón. */
export default function Arbol({ open, now, next, test, forget, past, school }: { open: boolean; now: number; next: { at: number; left: number }; test: boolean; forget: boolean; past: Past | null; school: string }) {
  const [group, setGroup] = useState<Group | null>(past?.group ?? null);
  const [view, setView] = useState<View>(past || (!test && now >= GIFTS) ? "tree" : "who");
  const [prizes, setPrizes] = useState<Prize[]>(past?.prizes ?? []);
  /** Las luces van detrás de los premios: se encienden al volver al árbol, para que se vea. */
  const [lights, setLights] = useState(() => lightsOf(past?.prizes ?? []));
  const [shown, setShown] = useState<number | null>(null);
  /** El premio acaba de salir (y no es que lo esté mirando otra vez). */
  const [fresh, setFresh] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  /** Ha tocado una casilla: en el móvil el formulario sube arriba del todo, para que el teclado no lo tape. No vuelve a bajar al salir de la casilla: movería el botón justo al tocarlo. */
  const [typing, setTyping] = useState(false);
  const [checking, setChecking] = useState(false);
  const [nudge, setNudge] = useState<number | null>(null);
  const [opening, setOpening] = useState<{ gift: number; from: DOMRect; prize: Opened | null } | null>(null);
  const [testDay, setTestDay] = useState(0);
  /** Días que han pasado con la página abierta. */
  const [passed, setPassed] = useState(0);
  const today = test ? testDay : now + passed;
  /** El regalo que tocaba el día que empezó (canOpen): quien llega tarde puede abrir también los de antes. La prueba empieza siempre el 25. */
  const [begun, setBegun] = useState<number | null>(test ? 0 : (past?.start ?? null));
  const hour = useSyncExternalStore(never, () => (test ? "" : hourThere(next.at)), () => "");
  const check = useEmailCheck(email);
  const title = useRef<HTMLHeadingElement>(null);
  const over = !test && today >= GIFTS;
  const closed = !test && (!open || today < 0 || (over && !past && !prizes.length));
  const target = lightsOf(prizes);
  /** Los que puede abrir ahora y aún no ha abierto. */
  const can = closed || over ? [] : Array.from({ length: GIFTS }, (_, i) => i).filter((i) => canOpen(i, today, begun ?? today) && !prizes.some((p) => p.gift === i));
  /** Por hoy ya está: ha abierto el suyo (y los de antes, si ha llegado tarde). */
  const rest = over || (!closed && !can.length);
  const prize = prizes.find((p) => p.gift === shown);
  /** Lo que se abre fuera: la guía o la invitación del pase. */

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

  /** La fiesta de Año Nuevo, a pantalla completa: después del regalo del 31 (Fiesta.tsx). */
  const [fiesta, setFiesta] = useState(false);
  // Al volver al árbol, una luz sale del regalo y vuela a encender algo del salón. Con el del 31 sube por el árbol, se enciende entero y empieza la fiesta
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
        // Primero se ve el árbol encendido; con «reducir movimiento», solo eso
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) party.current = [setTimeout(() => setFiesta(true), 2600)];
      });
    }, 550);
    return () => clearTimeout(t);
  }, [view, lights, target, shown]);

  // Quien tiene la página abierta cuando se abre el siguiente regalo lo ve sin recargar. Se cuenta lo que faltaba según el servidor, no la fecha del móvil
  useEffect(() => {
    const born = Date.now();
    const on = () => {
      const late = Date.now() - born - next.left - 1000;
      setPassed(late > 0 ? 1 + Math.floor(late / 864e5) : 0);
    };
    const t = setInterval(on, 10000);
    document.addEventListener("visibilitychange", on);
    addEventListener("pageshow", on);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", on);
      removeEventListener("pageshow", on);
    };
  }, [next.left]);

  // Quien cerró a mitad de la gala: al volver ve primero el premio gordo que le ha tocado hoy
  useEffect(() => {
    const mine = past?.prizes.find((p) => p.gift === now);
    if (!mine?.story || !BIGS.includes(mine.story.num) || store.get("arbol-visto") === String(now)) return;
    const t = setTimeout(() => {
      store.set("arbol-visto", String(now));
      setShown(now);
      setFresh(true);
      setView("prize");
    }, 0);
    return () => clearTimeout(t);
  }, [past, now]);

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
    for (const f of ["libro", "papel"]) new Image().src = `/arbol/${f}.webp`;
  }, [view]);

  const root = useRef<HTMLDivElement>(null);
  // Lo que mide el cartel de abajo con su botón: los regalos suben lo justo para que no los tape (--foot, en arbol.css)
  useEffect(() => {
    const el = root.current?.querySelector<HTMLElement>(".tr-bottom");
    if (!el) return;
    const on = new ResizeObserver(() => root.current?.style.setProperty("--foot", `${el.offsetHeight}px`));
    on.observe(el);
    return () => on.disconnect();
  }, [view]);
  // El árbol se mueve un poquito con el ratón: da profundidad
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
    setTyping(false);
  };
  // El «atrás» del móvil hace lo mismo que el botón de arriba, en vez de sacar de la página
  const guard = useRef(false);
  const goBack = useRef(() => {});
  useEffect(() => {
    goBack.current = () => {
      if (opening) return;
      if (view === "prize") setView("tree");
      else if (view === "form") reset();
      else if (view === "tree" && !prizes.length && !closed) setView("form");
    };
  });
  useEffect(() => {
    if (guard.current || view === "who" || (view === "tree" && (prizes.length || over))) return;
    guard.current = true;
    history.pushState(null, "");
  }, [view, prizes.length, over]);
  useEffect(() => {
    const on = () => {
      if (!guard.current) return;
      guard.current = false;
      goBack.current();
    };
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, []);

  /** El nombre ya lo tiene otra persona: se dice en el formulario, con la casilla del nombre elegida. */
  const badName = (text: string) => {
    setError(text);
    sounds.wrong();
    setTimeout(() => document.querySelector<HTMLInputElement>(".tr-panel [name=name]")?.focus(), 50);
  };
  const save = async () => {
    if (checking) return;
    if (!name.trim()) return setError("Escribe tu nombre y apellido.");
    if (name.trim().split(/\s+/).length < 2) return setError("Falta tu apellido.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim().replace(/\s+/g, ""))) return setError("Revisa tu email: le falta algo (por ejemplo, la @ o el «.com»).");
    if (check.stop()) return setError("");
    setError("");
    setChecking(true);
    // Si no hay conexión o tarda, se sigue: al abrir el regalo se vuelve a mirar
    const taken = await Promise.race([checkName({ name, email }).catch(() => ""), wait(5000).then(() => "")]);
    setChecking(false);
    if (taken) return badName(taken);
    sounds.select();
    wipe("ola", () => (setTyping(false), setView("tree")), ["#f7d150", "#5db8ea", "#2853b0"]);
  };

  const touch = async (i: number) => {
    if (opening || (!group && !over)) return;
    haptic();
    if (prizes.some((p) => p.gift === i)) {
      sounds.pop();
      setFresh(false);
      setShown(i);
      return setView("prize");
    }
    const no = closed ? (over ? "Los regalos se acabaron el 31 de diciembre." : "Todavía no se pueden abrir. ¡Vuelve muy pronto!") : can.includes(i) ? "" : i < today ? `El regalo del ${dayOf(i)} ya pasó: cada uno se abre solo en su día.` : i === today + 1 ? (hour ? `Este se abre a las ${hour}, hora de tu país. ¡Vuelve a por él!` : "Este se abre mañana. ¡Vuelve a por él!") : `Este se abre el día\u00a0${dayOf(i)}. ¡Vuelve a por él!`;
    if (no) {
      sounds.wrong();
      setNudge(i);
      setTimeout(() => setNudge(null), 600);
      return setError(no);
    }
    const el = document.querySelector(`[data-gift="${i}"]`);
    if (!el || !group) return;
    sounds.select();
    setError("");
    setOpening({ gift: i, from: el.getBoundingClientRect(), prize: null });
    const seen = prizes.flatMap((p) => (p.story ? [p.story.num] : []));
    // El premio lo decide siempre el servidor
    const lost = { error: "No hay buena conexión. Toca otra vez el regalo: no has perdido nada." };
    const ask = async () => {
      for (const ms of [...RETRY, 0]) {
        try {
          return await openGift({ group, gift: i, name, email, test, seen, key: browserKey() });
        } catch {
          if (ms) await wait(ms);
        }
      }
      return lost;
    };
    const r = await Promise.race([ask(), wait(GIVE_UP).then(() => ({ error: "Está tardando demasiado. Recarga la página y vuelve a abrirlo: no has perdido nada." }))]);
    if ("start" in r && r.start !== undefined) setBegun(r.start);
    if ("error" in r) {
      setOpening(null);
      if ("name" in r && r.name) {
        setView("form");
        return badName(r.error);
      }
      return setError(r.error);
    }
    if (r.story?.game) new Image().src = "/arbol/juegos.webp";
    if (r.story?.video) new Image().src = `https://i.ytimg.com/vi/${r.story.video}/hqdefault.jpg`;
    setOpening((o) => o && { ...o, prize: r });
  };
  const opened = () => {
    const p = opening?.prize;
    if (!p) return;
    setPrizes((all) => [...all, ...(p.all ?? []), p].filter((x, i, l) => l.findIndex((y) => y.gift === x.gift) === i));
    if (!test && p.gift === today) store.set("arbol-visto", String(p.gift));
    setShown(p.gift);
    setFresh(true);
    setView("prize");
    setTimeout(() => setOpening(null), 600);
  };
  const back = () => {
    sounds.select();
    wipe(prizes.length % 2 ? "ola" : "barras", () => setView("tree"), ["#cf5a2a", "#f7d150", "#2853b0"]);
  };

  const last = today === GIFTS - 1;
  const who = (past?.first || name.trim()).split(" ")[0];
  const sign = over
    ? ["Se acabaron los regalos", past || prizes.length ? "Toca uno para volver a verlo" : "¡Feliz Año Nuevo!"]
    : closed
      ? ["Abre muy pronto", "Un regalo cada día, hasta el 31"]
      : can.length > 1
        ? [`Tienes ${can.length} regalos para abrir`, hour && can.includes(today) ? `Primero el del ${dayOf(today)}: hasta las ${hour}, hora de tu país` : "Acabas de llegar: los de otros días también son tuyos"]
      : !rest && can[0] !== today
        ? ["Te queda un regalo por abrir", `Toca el del ${dayOf(can[0])}`]
      : !rest
        ? [`Hoy, el regalo del ${dayOf(today)}`, hour ? `Ábrelo antes de las ${hour}, hora de tu país` : last ? "Es el último: enciende el árbol" : "Tócalo para abrirlo"]
        : last ? ["¡Feliz Año Nuevo!", "Toca un regalo para volver a verlo"] : [`¡Hasta ${hour ? "pronto" : "mañana"}${who ? `, ${who}` : ""}!`, hour ? `El del ${dayOf(today + 1)} se abre a las ${hour}, hora de tu país` : `Mañana se abre el regalo del ${dayOf(today + 1)}`];

  return (
    <div ref={root} onPointerMove={tilt} data-view={view} data-typing={typing && view === "form"} data-one={!closed} data-done={view === "tree" && rest} className="tr-root relative flex min-h-svh flex-col overflow-clip bg-[#0b1430] text-white">
      <Tree today={over ? GIFTS : closed ? -1 : today} can={can} lights={view === "who" || view === "form" ? (awake ? GIFTS : 0) : lights} prizes={prizes} gifts={view === "tree" || view === "prize"} busy={opening?.gift ?? null} nudge={nudge} onGift={touch} />
      {opening && <Opening key={opening.gift} {...opening} quick={prizes.length > 0} plain={group === "nuevo"} first={(name.trim() || past?.first || "").split(" ")[0]} onDone={opened} />}

      {fiesta && <Fiesta first={(name.trim() || past?.first || "").split(" ")[0]} gifts={prizes.length} onEnd={() => wipe("gota", () => setFiesta(false), ["#cf5a2a", "#f7d150", "#2853b0"])} />}

      {test && <p className="relative z-20 bg-[#f7d150] px-4 py-1.5 text-center text-[16px] font-bold text-[#14161f]">Prueba: día {dayOf(today)}</p>}
      {/* Mientras se abre un regalo, con el teclado no se llega a lo que queda debajo */}
      <header inert={fiesta || (!!opening && view !== "prize")} className="pointer-events-none relative z-10 flex items-center justify-between gap-3 px-4 pt-[max(.8rem,env(safe-area-inset-top))] sm:px-8">
        {/* La misma web que la escuela (Pau, 25-12-2026): «Inicio» lleva a ella */}
        <a href={school} aria-label="Inicio: ir a la escuela de Pau" className="tr-press pointer-events-auto flex min-h-12 min-w-0 items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-5 text-[16px] font-bold text-[#14161f]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo-192.png" alt="" className="h-9 w-9 shrink-0 rounded-full" />
          Inicio
        </a>
        {(view === "form" || (view === "tree" && !prizes.length && !over) || view === "prize") && (
          <button type="button" onClick={view === "prize" ? back : view === "tree" && !closed ? () => (setError(""), setView("form")) : reset} className="tr-press pointer-events-auto min-h-12 shrink-0 rounded-full bg-white px-5 text-[16px] font-bold text-[#14161f]">
            ‹ {view === "prize" ? "Árbol" : "Volver"}
          </button>
        )}
      </header>

      <main key={`${view}${view === "prize" ? shown : ""}`} inert={fiesta || (!!opening && view !== "prize")} className="tr-main relative z-10 mx-auto flex w-full flex-1 flex-col px-5">
        {view === "who" && (
          <div className="tr-panel">
            <h1 ref={title} tabIndex={-1} className={h1}><Words text="¿Ya estás en la academia de Pau en Skool?" /></h1>
            <p style={nth(4)} className={`tr-pop mt-2 ${lead}`}>Un regalo <b className="text-white">cada día</b>, hasta el 31.{!closed && today >= LATE_DAY && " ¿Empiezas ahora? Abre también los anteriores."}</p>
            <div className="tr-pair mt-4 grid gap-3 sm:mt-7">
              <button type="button" onClick={() => pick("skool")} style={nth(6)} className="tr-pop tr-press tr-shine flex min-h-[88px] flex-col justify-center gap-0.5 rounded-[26px] bg-[#f7d150] px-6 py-3 text-left text-[#14161f] max-[350px]:px-4 sm:min-h-[112px] sm:px-8">
                <span className="text-[23px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[28px]">Sí, ya estoy dentro</span>
                <span className="text-[17px] font-semibold">★ Te tocan premios mejores</span>
              </button>
              <button type="button" onClick={() => pick("nuevo")} style={nth(8)} className="tr-pop tr-press flex min-h-[88px] flex-col justify-center gap-0.5 rounded-[26px] bg-white px-6 py-3 text-left text-[#14161f] max-[350px]:px-4 sm:min-h-[112px] sm:px-8">
                <span className="text-[23px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[28px]">Todavía no</span>
                <span className="text-[17px] font-semibold text-[#4a5163]">Regalos de bienvenida</span>
              </button>
            </div>
          </div>
        )}

        {view === "form" && group && (
          <form noValidate onSubmit={onForm(() => void save())} className="tr-panel">
            <h1 ref={title} tabIndex={-1} className={h1}><Words text="¿Para quién son los regalos?" /></h1>
            <p style={nth(2)} className={`tr-pop mt-2 ${lead}`}>{group === "skool" ? "Pon el email que usas en Skool." : "Pon tu nombre y tu email."}</p>
            <div onFocus={() => setTyping(true)} style={nth(4)} className="tr-pop tr-pair mt-4 grid items-start gap-3">
              <input name="name" aria-label="Nombre y apellido" placeholder="Nombre y apellido" autoComplete="name" enterKeyHint="next" onKeyDown={(e) => { if (e.key === "Enter" && !email.trim()) { e.preventDefault(); document.querySelector<HTMLInputElement>(".tr-panel [name=email]")?.focus(); } }} maxLength={80} value={name} onChange={(e) => (setName(e.target.value), setError(""))} className={field} />
              <EmailField value={email} onChange={(v) => (setEmail(v), setError(""))} check={check} className={field} placeholder={group === "skool" ? "Tu email de Skool" : "Tu email"} light hint={false} />
            </div>
            {error && <p role="alert" className={`mt-3 ${problem}`}>{error}</p>}
            <div style={nth(6)} className="tr-pop mt-4"><button disabled={checking} className={main}>{checking ? "Un momento…" : "Ver mis regalos"}</button></div>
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
            {error && <p key={`${error}${nudge}`} role="alert" className={`tr-pop max-w-[440px] text-balance ${problem}`}>{error}</p>}
            {lights >= GIFTS && !fiesta && <button type="button" onClick={() => (sounds.select(), setFiesta(true))} className="tr-press tr-again min-h-12 rounded-full bg-white px-6 text-[17px] font-bold text-[#14161f]">Ver la fiesta otra vez</button>}
            {rest && test && <button type="button" onClick={() => (last ? reset() : (setError(""), setTestDay(today + 1)))} className="tr-press min-h-12 rounded-full bg-[#f7d150] px-6 text-[17px] font-bold text-[#14161f]">{last ? "Empezar la prueba otra vez" : `Prueba: pasar al día ${dayOf(today + 1)}`}</button>}
            {/* En todos los árboles y siempre a la vista, se haya abierto ya el regalo o no (Pau, 30-12-2026) */}
            <a href={`${school}/por-dentro`} className={`${main} max-w-[440px]`}>Ver la escuela por dentro</a>
          </div>
        )}

        {view === "prize" && prize && (
          <Premio
            prize={prize}
            top={fresh ? (group === "nuevo" && prize.story?.pass === undefined ? (prize.gift === today ? "Tu regalo de hoy" : `Tu regalo del ${dayOf(prize.gift)}`) : undefined) : `Regalo del ${dayOf(prize.gift)}`}
            title={title}
            email={past?.email ?? email.trim().replace(/\s+/g, "").toLowerCase()}
            test={test}
            school={school}
            onBack={back}
            day={dayOf(prize.gift)}
            backText="Volver al árbol"
          />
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
