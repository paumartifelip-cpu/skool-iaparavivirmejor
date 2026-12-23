"use client";

import { nextSchoolDay } from "@/lib/core/today";
import Bola from "@/components/ui/Bola";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import GameCapsule from "@/components/game/GameCapsule";
import { BLOQUE, OBJ } from "@/components/game/objetos";
import { createPortal } from "react-dom";
import VmGlobe, { type GlobeCountry } from "./VmGlobe";
import AfterPaint from "@/components/ui/AfterPaint";
import { vmAttack } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { useMobile } from "@/lib/core/use-mobile";
import WORLD_DATA from "@/lib/game/world-data.json";
import { flag, type Country } from "@/lib/game/world-rules";
import { HOME, HOME_X, TEAM_IDS, TEAMS, type TeamId } from "@/lib/game/vm-rules";

const NAMES = new Map((WORLD_DATA as Country[]).map((c) => [c.id, c.name]));
const TIER = new Map((WORLD_DATA as Country[]).map((c) => [c.id, c.t]));
const PLACE = new Map((WORLD_DATA as Country[]).map((c) => [c.id, c.ll]));
// Las islas sin dibujo en el mapa no se pueden atacar (el servidor las rechaza)
const PLAYABLE = new Set((WORLD_DATA as Country[]).filter((c) => c.g.length).map((c) => c.id));
const TIER_NAME = ["", "Pequeño", "Mediano", "Grande", "Muy grande", "Enorme"];

export type Almost = {
  id: string;
  name: string;
  owner: TeamId | null;
  done: number;
  max: number;
};

/** El «Jugar» de «Tu siguiente paso», en el móvil: elige un país por ti (si lo suyo es retar, uno de otro equipo). */
export const PICK_EVENT = "vm:elige";

/** Lo que el móvil enseña en la portada (maqueta B · Switch): la cápsula de datos y el reto de ahora. */
export type PhoneHome = {
  streak: number;
  coins: number;
  xp: number;
  /** Preguntas que tiene el próximo ataque (el primero, guiado, tiene menos) */
  questions: number;
  /** Un país tuyo atacado: va antes que nada */
  defense: { id: string; title: string; sub: string } | null;
  /** El país del ataque a medias */
  playingCountry: string | null;
  /** Si no hay nada que jugar ahora: «Tu siguiente paso» o el premio por reclamar (una sola tarjeta debajo de los bloques) */
  extra?: ReactNode;
  /** Hay un premio por reclamar: el bloque Objetivos lleva un puntito */
  prize?: boolean;
  /** «Mañana se abre…»: lo siguiente que llega con los días. */
  soon?: string | null;
};

const noop = () => () => {};
/** Bloques de la portada del móvil: color liso, bolita arriba a la derecha y la palabra abajo a la izquierda. */
// Colores también para daltónicos (ver HomeView): azul oscuro, amarillo, naranja y azul cielo
const BLOCKS = [
  { id: "mapa", name: "Mapa", bg: "#2853b0", ink: "#fff", icon: BLOQUE.mapa, href: null },
  { id: "equipo", name: "Mi equipo", bg: "#f7d150", ink: "#3b2a00", icon: BLOQUE.equipo, href: "/juego/personajes" },
  { id: "tienda", name: "Tienda", bg: "#cf5a2a", ink: "#fff", icon: BLOQUE.tienda, href: "/juego/tienda" },
  { id: "objetivos", name: "Objetivos", bg: "#5db8ea", ink: "#0b2540", icon: BLOQUE.objetivos, href: "/juego/objetivos" },
] as const;

/** Los ataques vuelven a medianoche de España: «medianoche» allí y su hora de aquí para quien vive en otro sitio. */
function resetHour() {
  const h = new Date(nextSchoolDay()).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  return h === "00:00" ? "medianoche" : `las ${h}`;
}

/** La portada del juego: el globo, «A punto de caer» y la ficha del país que tocas. */
export default function VmHome({
  countries,
  myTeam,
  almost,
  canAttack,
  hasStep = false,
  playing = null,
  canReto,
  attacksLeft,
  admin,
  hud,
  panel,
  panelDot = false,
  start: startAt = null,
  phone,
}: {
  countries: GlobeCountry[];
  myTeam: TeamId | null;
  almost: Almost[];
  canAttack: boolean;
  /** Arriba ya está el botón «Jugar →» de los Primeros pasos: el mapa no repite otro */
  hasStep?: boolean;
  /** El ataque que tiene a medias, si hay: hasta acabarlo no puede empezar otro */
  playing?: string | null;
  canReto: boolean;
  attacksLeft: number;
  admin: boolean;
  /** Chapas de arriba a la derecha (ataques de hoy, racha, ayuda) */
  hud?: ReactNode;
  /** Lo que se abre con «Lo último»: noticias y demás, encima del mapa */
  panel?: ReactNode;
  panelDot?: boolean;
  /** País con el que se abre el mapa */
  start?: string | null;
  /** Móvil: portada con bloques y el mapa en su propia pantalla */
  phone?: PhoneHome;
}) {
  const router = useRouter();
  const mobile = useMobile();
  const [sel, setSel] = useState<string | null>(startAt);
  const [focus, setFocus] = useState<string | null>(startAt);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const [open, setOpen] = useState(false);
  // Móvil: el mapa es su propia pantalla. Con un país pedido (?pais=UG) se abre directamente en él.
  const [mapOpen, setMapOpen] = useState(startAt !== null);
  const pushed = useRef(false);
  const [below, setBelow] = useState(96);
  // Ya en el navegador (el globo no se monta durante la hidratación: en el móvil no hace falta en la portada)
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const resetAt = hydrated ? resetHour() : "medianoche";
  const byId = new Map(countries.map((c) => [c.id, c]));
  const score = TEAM_IDS.map((t) => ({ t, n: countries.filter((x) => x.owner === t).length })).sort((a, b) => b.n - a.n);
  const c = sel ? byId.get(sel) : null;

  function choose(id: string) {
    setSel(id);
    setFocus(id);
    setError(null);
  }
  /** Elegir un país por ti: el que está a punto de caer o el libre más fácil y más cerca de tu capital. */
  function suggestId(rival = false) {
    const ll = (id: string) => PLACE.get(id) ?? [0, 0];
    const home = ll(myTeam ? TEAMS[myTeam].capital : "ES");
    const far = (id: string) => Math.hypot(ll(id)[0] - home[0], ll(id)[1] - home[1]);
    const pick = (list: GlobeCountry[], need: (x: GlobeCountry) => number) => [...list].sort((a, b) => need(a) - need(b) || far(a.id) - far(b.id))[0]?.id;
    const free = countries.filter((x) => !x.owner && !x.capital && PLAYABLE.has(x.id));
    const rivals = canReto ? countries.filter((x) => x.owner && x.owner !== myTeam && !x.capital && !x.shield && PLAYABLE.has(x.id)) : [];
    return (rival ? pick(rivals, (x) => x.defense) : undefined) ?? pick(free, (x) => x.max - x.progress) ?? pick(rivals, (x) => x.defense);
  }
  function suggest(rival = false) {
    const id = suggestId(rival);
    if (!id) return;
    sounds.pop();
    choose(id);
  }
  // «Jugar →» de arriba: sin tener que acertar con el dedo en un país pequeño
  const suggestRef = useRef(suggest);
  useEffect(() => {
    // En el móvil, además, se abre la pantalla del mapa
    suggestRef.current = (rival = false) => {
      openMap();
      suggest(rival);
    };
  });
  useEffect(() => {
    const on = (e: Event) => suggestRef.current((e as CustomEvent<boolean>).detail);
    window.addEventListener(PICK_EVENT, on);
    return () => window.removeEventListener(PICK_EVENT, on);
  }, []);
  function attack(id = sel) {
    if (!id) return;
    setError(null);
    start(async () => {
      try {
        const r = await vmAttack(id);
        sounds.pop();
        router.push(`/juego/ataque/${r.id}`);
      } catch (e) {
        sounds.wrong();
        setError((e as Error).message);
      }
    });
  }

  // Móvil: abrir y cerrar el mapa. Se apunta en el historial (#mapa) para que «atrás» del teléfono lo cierre.
  function openMap() {
    if (mapOpen) return;
    setMapOpen(true);
    if (location.hash !== "#mapa") {
      history.pushState(null, "", "#mapa");
      pushed.current = true;
    }
  }
  function closeMap() {
    setSel(null);
    setOpen(false);
    if (pushed.current) {
      pushed.current = false;
      history.back();
      return;
    }
    setMapOpen(false);
    history.replaceState(null, "", location.pathname);
  }
  useEffect(() => {
    // Desde otra pantalla con /juego#mapa («Jugar» de Tu siguiente paso): el mapa abierto
    const t = setTimeout(() => location.hash === "#mapa" && setMapOpen(true));
    const pop = () => {
      const on = location.hash === "#mapa";
      if (!on) pushed.current = false;
      setMapOpen(on || new URLSearchParams(location.search).has("pais"));
      if (!on) setSel(null);
    };
    window.addEventListener("popstate", pop);
    return () => {
      clearTimeout(t);
      window.removeEventListener("popstate", pop);
    };
  }, []);
  // Con el mapa abierto: la página de debajo quieta y el hueco justo de la barra de abajo
  useEffect(() => {
    if (!mobile || !mapOpen) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const fit = () => {
      const tabs = document.querySelector<HTMLElement>("[data-bottom-tabs]");
      const r = tabs && getComputedStyle(tabs).display !== "none" ? tabs.getBoundingClientRect() : null;
      setBelow(r && r.height ? Math.max(0, window.innerHeight - r.top) : 0);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => {
      html.style.overflow = prev;
      window.removeEventListener("resize", fit);
    };
  }, [mobile, mapOpen]);

  // Ordenador: «Mapa» abre el mundo en pantalla completa de verdad, sin barras del navegador (Pau, 17-12-2026)
  function enterFull() {
    setFull(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  }
  function exitFull() {
    setFull(false);
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }
  // Al volver de la pantalla completa, el mapa de la página se vuelve a montar: que el escenario lo mida otra vez
  // (si no, se quedaba pequeño y sin globo)
  useEffect(() => {
    if (full) return;
    const id = requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    return () => cancelAnimationFrame(id);
  }, [full]);
  // Si sale con Esc del navegador, también se cierra el mapa a pantalla completa
  useEffect(() => {
    const off = () => !document.fullscreenElement && setFull(false);
    document.addEventListener("fullscreenchange", off);
    return () => document.removeEventListener("fullscreenchange", off);
  }, []);

  // Pantalla completa: la página de debajo no se mueve y Esc sale
  useEffect(() => {
    if (!full) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => e.key === "Escape" && exitFull();
    window.addEventListener("keydown", key);
    return () => {
      html.style.overflow = prev;
      window.removeEventListener("keydown", key);
    };
  }, [full]);

  // Cómo va el país (propuesta B, Pau 17-12-2026): una frase corta y unas casillas que se llenan.
  // Cada casilla es una partida ganada aquí (una partida = 3 preguntas).
  let status = "";
  let note = "";
  let slots: { total: number; filled: number; color: string; caption: string } | null = null;
  let action: "attack" | null = null;
  const parts = (n: number) => (n === 1 ? "1 partida" : `${n} partidas`);
  const boxes = (n: number) => (n === 1 ? "la casilla" : `las ${n} casillas`);
  const mineColor = myTeam ? TEAMS[myTeam].color : "#fff";
  if (c) {
    if (c.capital) status = `Es la capital del equipo ${TEAMS[c.owner!].name}: no se puede atacar.`;
    else if (c.owner && c.owner === myTeam) {
      status = "Es de tu equipo. Protección:";
      slots = { total: c.defense, filled: c.defense, color: "#34c759", caption: `Otro equipo tendría que ganar aquí ${parts(c.defense)} para quitároslo.` };
      note = "Cada lección que hacéis lo protege más.";
    } else if (c.owner) {
      status = `Es del equipo ${TEAMS[c.owner].name}. Llena ${boxes(c.defense)} y será vuestro.`;
      slots = { total: c.defense, filled: 0, color: mineColor, caption: `0 de ${parts(c.defense)} ganadas` };
      if (c.shield) note = "Ahora tiene escudo: espera unas horas para retarlo.";
      else if (canReto) action = "attack";
      else if (myTeam) note = "Podrás retarlo cuando se abra en tus Primeros pasos.";
    } else {
      const left = c.max - c.progress;
      status = !myTeam
        ? `Está libre. Hacen falta ${parts(c.max)} ganadas para conquistarlo.`
        : c.progress
          ? `Tu equipo ya lleva ${c.progress}. ¡${left === 1 ? "Falta 1" : `Faltan ${left}`}!`
          : `Está libre. Llena ${boxes(c.max)} y es de tu equipo.`;
      slots = { total: c.max, filled: c.progress, color: mineColor, caption: `${c.progress} de ${parts(c.max)} ganadas` };
      action = "attack";
    }
    if (!canAttack) action = null;
  }
  // Las casillas: llenas = partidas ganadas (se ven por la luz, no solo por el color). Con muchas, una barra seguida.
  const slotBar = slots && slots.total > 0 && (
    <div className="mt-3">
      {slots.total <= 12 ? (
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: slots.total }, (_, i) => (
            <span key={i} className="h-3 flex-1 rounded-full" style={{ background: i < slots.filled ? slots.color : "rgba(255,255,255,.14)" }} />
          ))}
        </div>
      ) : (
        <span className="block h-3 overflow-hidden rounded-full bg-white/[.14]" aria-hidden>
          <span className="block h-full rounded-full" style={{ width: `${(slots.filled / slots.total) * 100}%`, background: slots.color }} />
        </span>
      )}
      <p className="mt-2 text-[14px] leading-snug text-white/70">{slots.caption}</p>
    </div>
  );
  const short = status;
  // La razón de no poder atacar, siempre dicha (antes, con un ataque a medias, no salía nada)
  const why = !c || c.capital || c.owner === myTeam || canAttack || admin || !myTeam ? "" : playing ? "Antes, acaba el ataque que tienes a medias." : attacksLeft <= 0 ? `Ya has hecho tus ataques de hoy. Tienes más a ${resetAt}.` : "";

  const almostList = almost.map((a) => (
    <button
      key={a.id}
      type="button"
      onClick={() => {
        choose(a.id);
        setOpen(false);
      }}
      className={`block w-full rounded-[16px] bg-[#0b1238]/70 px-3.5 py-2.5 text-left ring-1 backdrop-blur-md transition hover:bg-[#16205a]/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${sel === a.id ? "ring-white" : "ring-white/15"}`}
    >
      <span className="flex items-center justify-between gap-2 text-[14px]">
        <span className="truncate font-semibold">
          {flag(a.id)} {a.name}
        </span>
        <span className="shrink-0 tabular-nums text-white/60">{a.max - a.done === 1 ? "falta 1" : `faltan ${a.max - a.done}`}</span>
      </span>
      <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/10">
        <span className="block h-full rounded-full" style={{ width: `${(a.done / a.max) * 100}%`, background: myTeam ? TEAMS[myTeam].color : "#fff" }} />
      </span>
    </button>
  ));

  const news = open && panel && (
              <aside
      className={
        mobile
          ? "sheet-in fixed inset-x-0 bottom-0 top-[64px] z-[160] overflow-y-auto overscroll-contain rounded-t-[28px] bg-[#0b1238] px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4 text-white ring-1 ring-white/20"
          : "vm-in absolute bottom-3 right-3 top-[64px] z-30 w-[min(400px,calc(100%-24px))] overflow-y-auto overscroll-contain rounded-[24px] bg-[#0b1238]/90 p-5 ring-1 ring-white/15 shadow-[0_30px_80px_-30px_rgba(0,0,0,.8)] backdrop-blur-xl sm:right-4"
      }
    >
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-2.5 text-[24px] font-bold tracking-[-0.01em]">
                    <Bola name="b-jugar" size={40} /> Lo último
                  </p>
                  <button type="button" onClick={() => setOpen(false)} className="grid h-8 w-8 max-sm:h-12 max-sm:w-12 max-sm:text-[22px] place-items-center rounded-full bg-white/10 text-white/70 hover:bg-white/20" aria-label="Cerrar">
                    ×
                  </button>
                </div>
                {hud && <div className="mt-4 flex flex-wrap gap-2 lg:hidden">{hud}</div>}
                {almost.length > 0 && (
                  <section className="mt-5 space-y-2 lg:hidden">
                    <p className="text-[12px] font-semibold uppercase tracking-[.18em] text-white/55">A punto de caer</p>
                    {almostList}
                  </section>
                )}
                <div className="mt-5">{panel}</div>
              </aside>
            );
  const card = c && (
              <div key={c.id} className="vm-in absolute inset-x-3 bottom-3 rounded-[24px] bg-[#0f1b4d]/80 p-5 ring-1 ring-white/25 shadow-[0_30px_80px_-30px_rgba(0,0,0,.7)] backdrop-blur-xl sm:left-5 sm:right-auto sm:w-[360px]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[13px] text-white/50">
                      {TIER_NAME[TIER.get(c.id) ?? 1]}
                      {HOME.has(c.id) && <span className="ml-2 rounded-full bg-[#ffd60a]/15 px-2 py-0.5 text-[11.5px] font-semibold text-[#ffd60a]"><Bola name="o-escudo" size={16} className="-my-1 mr-1 align-middle" />Defensa ×{HOME_X}</span>}
                    </p>
                    <h2 className="mt-0.5 text-[24px] font-semibold tracking-[-0.02em]">
                      {flag(c.id)} {NAMES.get(c.id)}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSel(null)}
                    className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white/70 hover:bg-white/20"
                    aria-label="Cerrar"
                  >
                    ×
                  </button>
                </div>
                <p className="mt-2 text-[15px] leading-snug text-white/80">{status}</p>
                {slotBar}
                {note && <p className="mt-2 text-[14px] leading-snug text-white/60">{note}</p>}
                {action === "attack" && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => attack()}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-full vm-white py-3.5 text-[16px] font-semibold transition hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(255,255,255,.35)] disabled:opacity-60"
                  >
                    <Bola name="o-ataque" size={26} className="-my-2" />
                    {pending ? "Preparando…" : c.owner ? "Retar" : "Atacar"}
                  </button>
                )}
                {why && <p className="mt-3 text-[14px] text-white/55">{why}</p>}
                {admin && <p className="mt-3 text-[13px] text-white/45">Los administradores miran, pero no atacan.</p>}
                {error && <p className="mt-3 text-[14px] text-[#ff8a80]">{error}</p>}
              </div>
            );
  // En el móvil, la ficha es una hoja pegada abajo, por encima de la barra: el botón «Atacar» se ve siempre entero
  const sheet = c && (
    <div key={c.id} role="dialog" aria-label={NAMES.get(c.id)} className="sheet-in fixed inset-x-0 bottom-0 z-[160] rounded-t-[24px] bg-[#0f1838] px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-4 text-white shadow-[0_-12px_30px_rgba(0,0,0,.45)] ring-1 ring-white/10">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 text-[22px] font-medium leading-tight tracking-[-0.01em]">
          {flag(c.id)} {NAMES.get(c.id)}
        </h2>
        <button type="button" onClick={() => setSel(null)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-[22px] leading-none" aria-label="Cerrar">
          ×
        </button>
      </div>
      <p className="mt-1 text-[16px] leading-snug text-white/80">{short}</p>
      {slotBar}
      {note && <p className="mt-2 text-[15px] leading-snug text-white/60">{note}</p>}
      {why && <p className="mt-2 text-[16px] leading-snug text-[#ffd60a]">{why}</p>}
      {admin && <p className="mt-2 text-[15px] text-white/70">Los administradores miran, pero no atacan.</p>}
      {error && <p className="mt-2 text-[16px] text-[#ff8a80]">{error}</p>}
      {action === "attack" ? (
        <button type="button" disabled={pending} onClick={() => attack()} className="vm-white mt-4 min-h-[52px] w-full rounded-full text-[17px] font-semibold disabled:opacity-60">
          {pending ? "Preparando…" : c.owner ? "Retar" : "Atacar"}
        </button>
      ) : playing && why ? (
        <button type="button" onClick={() => router.push(`/juego/ataque/${playing}`)} className="vm-white mt-4 min-h-[52px] w-full rounded-full text-[17px] font-semibold">
          Seguir mi ataque
        </button>
      ) : canAttack ? (
        <button type="button" onClick={() => suggest()} className="vm-white mt-4 min-h-[52px] w-full rounded-full text-[17px] font-semibold">
          Buscar otro país
        </button>
      ) : null}
    </div>
  );

  // ---------- Móvil (maqueta B · Switch): portada con 4 bloques y el mapa en su propia pantalla ----------
  const suggested = myTeam && canAttack ? suggestId() : undefined;
  const sc = suggested ? byId.get(suggested) : undefined;
  const btn = "flex h-[54px] shrink-0 items-center justify-center rounded-full px-[18px] text-[18px] font-extrabold text-white disabled:opacity-60";
  const blue = { background: "#2f7bff" };
  // El reto de ahora: defender va antes que nada; luego el ataque a medias; luego el país que te sugerimos
  let mission: { icon: (typeof OBJ)[keyof typeof OBJ]; title: string; sub: string; action: ReactNode } | null = null;
  if (phone?.defense)
    mission = {
      icon: OBJ.escudo,
      title: phone.defense.title,
      sub: phone.defense.sub,
      action: (
        <Link href={`/juego/defender/${phone.defense.id}`} className={btn} style={blue}>
          Defender
        </Link>
      ),
    };
  else if (playing)
    mission = {
      icon: OBJ.ataque,
      title: phone?.playingCountry ? `${flag(phone.playingCountry)} ${NAMES.get(phone.playingCountry) ?? ""}` : "Tu ataque",
      sub: "Lo tienes a medias",
      action: (
        <Link href={`/juego/ataque/${playing}`} className={btn} style={blue}>
          Seguir
        </Link>
      ),
    };
  else if (sc)
    mission = {
      icon: OBJ.ataque,
      title: `${sc.owner ? "Reta" : "Conquista"} ${NAMES.get(sc.id) ?? ""}`,
      sub: `${phone?.questions ?? 5} preguntas`,
      action: (
        <button type="button" disabled={pending} onClick={() => attack(sc.id)} className={btn} style={blue}>
          {pending ? "…" : sc.owner ? "Retar" : "Atacar"}
        </button>
      ),
    };
  // Hay algo que jugar ahora (defender, seguir o atacar): esa es la tarjeta de la portada
  const playable = !!mission;
  if (!mission && myTeam && !admin)
    mission = {
      icon: OBJ.trofeo,
      title: attacksLeft <= 0 ? "Hoy ya has jugado" : "Mira el mapa",
      sub: attacksLeft <= 0 ? `Más ataques a ${resetAt}` : "Toca un país",
      action: null,
    };
  const missionCard = mission && (
    <div className="flex items-center gap-2 rounded-[28px] py-3 pl-2.5 pr-3" style={{ background: "#fff", color: "#14161f" }}>
      <Bola name={mission.icon} size={56} />
      <div className="min-w-0 flex-1">
        {/* En dos líneas si no cabe y algo más pequeña en pantallas muy estrechas (con la letra grande salía «Conqui…») */}
        <p className="line-clamp-2 text-[18px] font-bold leading-tight max-[340px]:!text-[16px]">{mission.title}</p>
        <p className="line-clamp-2 text-[15px] leading-snug max-sm:!text-[15px]" style={{ color: "#6b7080" }}>
          {mission.sub}
        </p>
      </div>
      {mission.action}
    </div>
  );
  const phoneError = error && !c && <p className="rounded-[20px] px-4 py-3 text-[16px] text-[#ff8a80]" style={{ background: "rgba(255,69,58,.12)" }}>{error}</p>;

  const phoneHome = phone && (
    <div className="pc-hub space-y-3 sm:hidden">
      <nav data-tour-spot="juego-menu" aria-label="Juego" className="pc-blocks grid grid-cols-2 gap-3">
        {BLOCKS.map((b) => {
          const inner = (
            <>
              <span aria-hidden className="absolute -right-[30px] -top-[40px] h-[150px] w-[150px] rounded-full" style={{ background: "rgba(255,255,255,.14)" }} />
              <Bola
                first
                name={b.icon}
                size={116}
                className={`pc-block-bola absolute right-1.5 top-1.5 ${b.id === "equipo" ? "!h-[min(104px,64%)] !w-[min(148px,92%)]" : "!h-[min(116px,72%)] !w-[min(116px,72%)]"}`}
              />
              <span className="pc-block-label absolute bottom-4 left-[18px] !text-[22px] font-extrabold leading-none tracking-[-0.01em]">{b.name}</span>
              {b.id === "objetivos" && phone.prize && (
                <span role="status" aria-label="Tienes un premio por reclamar" className="absolute left-[18px] top-4 h-3.5 w-3.5 rounded-full ring-[3px] ring-white" style={{ background: "#ff3b30" }} />
              )}
            </>
          );
          const cls = "pc-block relative block h-[clamp(128px,calc((100dvh-420px)/2),170px)] overflow-hidden rounded-[28px] text-left active:opacity-90";
          const style = { background: b.bg, color: b.ink };
          return b.href ? (
            <Link key={b.id} href={b.href} data-tour-sub={b.href} className={cls} style={style}>
              {inner}
            </Link>
          ) : (
            <button
              key={b.id}
              type="button"
              data-tour-spot="juego-mapa"
              onClick={() => {
                sounds.pop();
                // Ordenador: el mundo a pantalla completa (antes bajaba hasta el mapa)
                if (!mobile) enterFull();
                else openMap();
              }}
              className={cls}
              style={style}
            >
              {inner}
            </button>
          );
        })}
      </nav>
      {phoneError}
      {/* UNA sola tarjeta (Pau: «muy cargado»): defender > ataque a medias > reto > paso o premio */}
      <div data-tour-spot="juego-ahora">{playable ? missionCard : (phone.extra ?? missionCard)}</div>
      {/* Lo que llega otro día («Mañana se abre la tienda»), si la tarjeta de arriba no lo dice */}
      {phone.soon && (playable || !phone.extra) && <p className="px-2 text-center text-[16px] leading-snug text-white/80">🔒 {phone.soon}</p>}
    </div>
  );

  const phoneMap = mobile && mapOpen && (
    <div className="fixed inset-0 z-[25] flex flex-col text-white" style={{ background: "radial-gradient(130% 70% at 50% 0%,#18306b 0%,#0b1433 50%,#060b1f 100%)" }}>
      <div className="flex items-center justify-between gap-2 px-4 pt-[calc(env(safe-area-inset-top)+12px)]">
        <button type="button" onClick={closeMap} aria-label="Volver al juego" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[26px] font-semibold leading-none" style={{ background: "#fff", color: "#14161f" }}>
          <span aria-hidden className="-mt-0.5">‹</span>
        </button>
        {phone && <GameCapsule streak={phone.streak} coins={phone.coins} xp={phone.xp} className="min-w-0" />}
        {panel ? (
          <button
            type="button"
            data-tour-spot="juego-ultimo"
            onClick={() => {
              sounds.pop();
              setOpen((o) => !o);
            }}
            aria-expanded={open}
            aria-label="Lo último"
            className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full"
            style={{ background: "rgba(255,255,255,.12)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.16)" }}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
            {panelDot && !open && <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-[#ff453a]" />}
          </button>
        ) : (
          <span className="w-11" />
        )}
      </div>
      {/* Marcador: una sola fila pequeña, encima del globo y sin taparlo */}
      <div data-tour-spot="juego-marcador" className="mt-3 flex justify-center gap-1.5 px-4">
        {score.map(({ t, n }) => (
          <span key={t} className="flex h-7 items-center gap-1.5 rounded-full pl-1 pr-2.5 text-[13px] font-semibold" style={{ background: "rgba(255,255,255,.1)", boxShadow: t === myTeam ? "inset 0 0 0 1.5px rgba(255,255,255,.7)" : undefined }}>
            <span className="grid h-5 min-w-5 place-items-center rounded-full px-1 text-[12px] font-bold tabular-nums" style={{ background: TEAMS[t].color, color: t === "amarillo" ? "#3d2c00" : "#fff" }}>
              {n}
            </span>
            {t === myTeam ? TEAMS[t].name : <span className="sr-only">{TEAMS[t].name}</span>}
          </span>
        ))}
      </div>
      <div data-tour-spot="juego-mapa" className="vm-phone-map relative min-h-0 flex-1">
        {/* El globo, un fotograma después: la pantalla del mapa sale al instante al tocar «Mapa» */}
        <AfterPaint>
          <VmGlobe countries={countries} myTeam={myTeam} selected={sel} onSelect={choose} focus={focus} lift={!!c} />
        </AfterPaint>
      </div>
      <div className="px-4 pt-3" style={{ paddingBottom: below + 12 }}>
        {phoneError}
        {/* Con un país tocado, su ficha (abajo) ya trae el botón: el reto se aparta */}
        {c ? null : missionCard ?? (!myTeam && !admin && (
          <a href="/juego" className="flex min-h-[54px] items-center justify-center rounded-full text-[17px] font-bold" style={{ background: "#fff", color: "#14161f" }}>
            Recarga para unirte a un equipo
          </a>
        ))}
      </div>
    </div>
  );

  return (
    <>
      {phoneHome}
      {phoneMap && createPortal(phoneMap, document.body)}
      {mobile && (news || sheet) && createPortal(open ? news : sheet, document.body)}
      {(() => {
        const map = (
          <>
            {hydrated && !mobile && <VmGlobe countries={countries} myTeam={myTeam} selected={sel} onSelect={choose} focus={focus} lift={false} />}
            {/* Arriba a la derecha: tus datos de hoy, Lo último y pantalla completa */}
            <div className="absolute right-3 top-3 z-20 flex items-center gap-2 sm:right-4 sm:top-4">
              {hud && <div className="hidden items-center gap-2 lg:flex">{hud}</div>}
              {panel && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.pop();
                    setOpen((o) => !o);
                  }}
                  aria-expanded={open}
                  data-tour-spot="juego-ultimo"
                  className={`vm-chip relative max-sm:h-12 max-sm:min-w-12 max-sm:bg-[#24408f]/90 max-sm:backdrop-blur-none ${open ? "vm-white" : ""}`}
                >
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                  </svg>
                  <span className="hidden sm:inline">Lo último</span>
                  {panelDot && !open && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#ff453a] shadow-[0_0_10px_#ff453a]" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  sounds.pop();
                  if (full) exitFull();
                  else enterFull();
                }}
                className={full ? "flex min-h-[52px] items-center gap-2 rounded-full bg-[#ff6a1a] px-6 text-[18px] font-bold text-white shadow-[0_10px_30px_-8px_rgba(0,0,0,.6)] transition hover:bg-[#f25c0c] max-sm:hidden" : "vm-chip max-sm:hidden"}
                aria-label={full ? "Salir de pantalla completa" : "Pantalla completa"}
              >
                {full ? (
                  <>
                    <span aria-hidden className="text-[22px] leading-none">×</span> Salir
                  </>
                ) : (
                  "⛶"
                )}
              </button>
            </div>
            {/* A punto de caer: a la derecha, sin tapar el globo */}
            {almost.length > 0 && !open && (
              <section className="absolute right-4 top-[72px] z-10 hidden w-[270px] space-y-2 lg:block">
                <p className="px-1 text-[12px] font-semibold uppercase tracking-[.18em] text-white/55">A punto de caer</p>
                {almostList}
              </section>
            )}
            {!mobile && news}
            {/* Marcador: cuántos países tiene cada equipo */}
            <div data-tour-spot="juego-marcador" className="pointer-events-none absolute left-3 right-20 top-3 flex flex-wrap gap-1.5 max-sm:flex-nowrap max-sm:gap-1 sm:left-4 sm:right-auto sm:top-4 sm:flex-col">
              {score.map(({ t, n }, i) => (
                <div
                  key={t}
                  className={`vm-in flex items-center gap-1.5 rounded-full bg-white/15 max-sm:bg-[#24408f]/90 max-sm:backdrop-blur-none py-0.5 pl-0.5 pr-2.5 text-[12px] font-semibold sm:gap-2 sm:py-1 sm:pl-1 sm:pr-3 sm:text-[13px] text-white ring-1 backdrop-blur-md ${t === myTeam ? "ring-white/70" : "ring-white/15 max-sm:pr-0.5"}`}
                  style={{ animationDelay: `${0.4 + i * 0.12}s` }}
                >
                  <span className="grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[12px] font-bold tabular-nums" style={{ background: TEAMS[t].color, color: t === "amarillo" ? "#3d2c00" : "#fff" }}>
                    {n}
                  </span>
                  {/* Móvil: solo el número de cada color (y el nombre del tuyo): una fila, sin tapar el globo */}
                  <span className={t === myTeam ? "" : "max-sm:sr-only"}>{TEAMS[t].name}</span>
                  {t === myTeam && <span className="hidden text-[11px] font-medium text-white/70 sm:inline">· tú</span>}
                </div>
              ))}
            </div>
            {!c && !myTeam && !admin && (
              <a href="/juego" className="vm-in vm-white absolute bottom-5 left-4 rounded-full px-5 py-2 text-[14px] font-semibold sm:left-1/2 sm:-translate-x-1/2">
                Recarga para unirte a un equipo →
              </a>
            )}
            {!c && myTeam && canAttack && !hasStep && (
              <button type="button" onClick={() => suggest()} className="vm-in vm-white absolute bottom-3 left-3 right-[76px] min-h-[52px] rounded-full px-4 text-[17px] font-semibold leading-tight shadow-[0_10px_30px_-10px_rgba(0,0,0,.5)] sm:hidden">
                Elegir un país
              </button>
            )}
            {!c && (myTeam || admin) && (
              <p className="vm-in vm-white pointer-events-none max-sm:hidden absolute bottom-5 left-4 whitespace-nowrap rounded-full px-5 py-2 text-[14px] font-semibold shadow-[0_10px_30px_-10px_rgba(0,0,0,.5)] sm:left-1/2 sm:-translate-x-1/2" style={{ animationDelay: "1.6s" }}>
                Toca un país<span className="hidden sm:inline"> para conquistarlo</span>
              </p>
            )}
            {!mobile && card}
          </>
        );
        return full ? (
          createPortal(<div className="vm-sky fixed inset-0 z-[150] h-[100dvh] overflow-hidden text-white">{map}</div>, document.body)
        ) : (
          <section id="mapa" data-tour-spot="juego-mapa" className="max-sm:hidden vm-sky relative min-h-[240px] flex-1 scroll-mt-4 overflow-hidden rounded-[28px] ring-1 ring-white/15 shadow-[0_40px_120px_-40px_rgba(59,139,255,.55)]">{map}</section>
        );
      })()}
    </>
  );
}
