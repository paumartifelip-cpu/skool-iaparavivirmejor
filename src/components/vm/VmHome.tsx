"use client";

import Bola from "@/components/ui/Bola";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import VmGlobe, { type GlobeCountry } from "./VmGlobe";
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
}) {
  const router = useRouter();
  const mobile = useMobile();
  const [sel, setSel] = useState<string | null>(startAt);
  const [focus, setFocus] = useState<string | null>(startAt);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const [open, setOpen] = useState(false);
  const byId = new Map(countries.map((c) => [c.id, c]));
  const score = TEAM_IDS.map((t) => ({ t, n: countries.filter((x) => x.owner === t).length })).sort((a, b) => b.n - a.n);
  const c = sel ? byId.get(sel) : null;

  function choose(id: string) {
    setSel(id);
    setFocus(id);
    setError(null);
  }
  /** Elegir un país por ti: el que está a punto de caer o el libre más fácil y más cerca de tu capital. */
  function suggest(rival = false) {
    const ll = (id: string) => PLACE.get(id) ?? [0, 0];
    const home = ll(myTeam ? TEAMS[myTeam].capital : "ES");
    const far = (id: string) => Math.hypot(ll(id)[0] - home[0], ll(id)[1] - home[1]);
    const pick = (list: GlobeCountry[], need: (x: GlobeCountry) => number) => [...list].sort((a, b) => need(a) - need(b) || far(a.id) - far(b.id))[0]?.id;
    const free = countries.filter((x) => !x.owner && !x.capital && PLAYABLE.has(x.id));
    const rivals = canReto ? countries.filter((x) => x.owner && x.owner !== myTeam && !x.capital && !x.shield && PLAYABLE.has(x.id)) : [];
    const id = (rival ? pick(rivals, (x) => x.defense) : undefined) ?? pick(free, (x) => x.max - x.progress) ?? pick(rivals, (x) => x.defense);
    if (!id) return;
    sounds.pop();
    choose(id);
  }
  // «Jugar →» de arriba: sin tener que acertar con el dedo en un país pequeño
  const suggestRef = useRef(suggest);
  useEffect(() => {
    suggestRef.current = suggest;
  });
  useEffect(() => {
    const on = (e: Event) => suggestRef.current((e as CustomEvent<boolean>).detail);
    window.addEventListener(PICK_EVENT, on);
    return () => window.removeEventListener(PICK_EVENT, on);
  }, []);
  function attack() {
    if (!sel) return;
    setError(null);
    start(async () => {
      try {
        const r = await vmAttack(sel);
        sounds.pop();
        router.push(`/juego/ataque/${r.id}`);
      } catch (e) {
        sounds.wrong();
        setError((e as Error).message);
      }
    });
  }

  // Pantalla completa: la página de debajo no se mueve y Esc sale
  useEffect(() => {
    if (!full) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", key);
    return () => {
      html.style.overflow = prev;
      window.removeEventListener("keydown", key);
    };
  }, [full]);

  let status = "";
  let action: "attack" | null = null;
  const wins = (n: number) => (n === 1 ? "1 victoria" : `${n} victorias`);
  if (c) {
    if (c.capital) status = `Capital del equipo ${TEAMS[c.owner!].name}. No se puede atacar.`;
    else if (c.owner && c.owner === myTeam) status = `Es de tu equipo. Para quitároslo, otro equipo tendría que ganar aquí ${wins(c.defense)}. Cada lección que hacéis lo hace más difícil.`;
    else if (c.owner) {
      status = `Es del equipo ${TEAMS[c.owner].name}. Para quitárselo, tu equipo tiene que ganar aquí ${wins(c.defense)}.`;
      if (c.shield) status += " 🛡️ Ahora tiene escudo: espera unas horas para retarlo.";
      else if (canReto) action = "attack";
      else if (myTeam) status += " Podrás retarlo cuando se abra en tus Primeros pasos.";
    } else {
      status = !myTeam
        ? `Nadie lo tiene todavía. Para conquistarlo hay que ganar aquí ${wins(c.max)}.`
        : c.progress
          ? `Nadie lo tiene todavía. Tu equipo ya ha ganado aquí ${c.progress} de ${c.max} veces: os ${c.max - c.progress === 1 ? "falta" : "faltan"} ${wins(c.max - c.progress)}.`
          : `Nadie lo tiene todavía. Si tu equipo gana aquí ${wins(c.max)}, es vuestro.`;
      action = "attack";
    }
    if (!canAttack) action = null;
  }
  // En el móvil, lo mismo en una frase corta
  let short = "";
  if (c) {
    const left = c.max - c.progress;
    const times = (n: number) => (n === 1 ? "1 vez" : `${n} veces`);
    if (c.capital) short = `Es la capital del equipo ${TEAMS[c.owner!].name}: no se puede atacar.`;
    else if (c.owner && c.owner === myTeam) short = "¡Ya es de tu equipo! Elige otro.";
    else if (c.owner && c.shield) short = "Ahora tiene escudo 🛡️. Elige otro.";
    else if (c.owner) short = `Es del equipo ${TEAMS[c.owner].name}. ${canReto ? `Gana aquí ${times(c.defense)} y es vuestro.` : "Todavía no puedes retarlo: elige uno gris."}`;
    else if (c.progress) short = left === 1 ? "¡Gana 1 vez más y es vuestro!" : `Gana ${times(left)} más y es vuestro.`;
    else if (c.max === 1) short = "Está libre. ¡Gana aquí y es vuestro!";
    else short = `Está libre. Gana aquí ${times(c.max)} y es vuestro.`;
  }
  // La razón de no poder atacar, siempre dicha (antes, con un ataque a medias, no salía nada)
  const why = !c || c.capital || c.owner === myTeam || canAttack || admin || !myTeam ? "" : playing ? "Antes, acaba el ataque que tienes a medias." : attacksLeft <= 0 ? "Ya has hecho tus ataques de hoy. Mañana, más." : "";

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
                  <p className="font-semibold max-sm:text-[22px] max-sm:font-normal sm:text-[13px] sm:uppercase sm:tracking-[.2em] sm:text-white/55">Lo último</p>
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
                      {HOME.has(c.id) && <span className="ml-2 rounded-full bg-[#ffd60a]/15 px-2 py-0.5 text-[11.5px] font-semibold text-[#ffd60a]"><Bola name="defender" size={16} className="-my-1 mr-1 align-middle" />Defensa ×{HOME_X}</span>}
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
                <p className="mt-2 text-[15px] leading-snug text-white/75">{status}</p>
                {(c.owner || c.progress > 0) && !c.capital && (
                  <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-white/10">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${((c.owner ? c.defense : c.progress) / c.max) * 100}%`,
                        background: c.owner ? TEAMS[c.owner].color : myTeam ? TEAMS[myTeam].color : "#fff",
                      }}
                    />
                  </span>
                )}
                {action === "attack" && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={attack}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-full vm-white py-3.5 text-[16px] font-semibold transition hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(255,255,255,.35)] disabled:opacity-60"
                  >
                    <Bola name="batalla" size={26} className="-my-2" />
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
      <p className="mt-1 text-[16px] leading-snug text-white/75">{short}</p>
      {why && <p className="mt-2 text-[16px] leading-snug text-[#ffd60a]">{why}</p>}
      {admin && <p className="mt-2 text-[15px] text-white/70">Los administradores miran, pero no atacan.</p>}
      {error && <p className="mt-2 text-[16px] text-[#ff8a80]">{error}</p>}
      {action === "attack" ? (
        <button type="button" disabled={pending} onClick={attack} className="vm-white mt-4 min-h-[52px] w-full rounded-full text-[17px] font-semibold disabled:opacity-60">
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

  return (
    <>
      {mobile && (news || sheet) && createPortal(open ? news : sheet, document.body)}
      {(() => {
        const map = (
          <>
            <VmGlobe countries={countries} myTeam={myTeam} selected={sel} onSelect={choose} focus={focus} lift={mobile && !!c} />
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
                  📰<span className="hidden sm:inline"> Lo último</span>
                  {panelDot && !open && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#ff453a] shadow-[0_0_10px_#ff453a]" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  sounds.pop();
                  setFull((f) => !f);
                }}
                className="vm-chip max-sm:hidden"
                aria-label={full ? "Salir de pantalla completa" : "Pantalla completa"}
              >
                {full ? "✕ Salir" : "⛶"}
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
                👆 Toca un país<span className="hidden sm:inline"> para conquistarlo</span>
              </p>
            )}
            {!mobile && card}
          </>
        );
        return full ? (
          createPortal(<div className="vm-sky fixed inset-0 z-[150] h-[100dvh] overflow-hidden text-white">{map}</div>, document.body)
        ) : (
          <section id="mapa" data-tour-spot="juego-mapa" className="vm-sky relative min-h-[240px] flex-1 scroll-mt-4 overflow-hidden rounded-[28px] ring-1 ring-white/15 shadow-[0_40px_120px_-40px_rgba(59,139,255,.55)]">{map}</section>
        );
      })()}
    </>
  );
}
