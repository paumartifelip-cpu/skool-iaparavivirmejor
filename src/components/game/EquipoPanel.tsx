"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { playDuel, saveEquipo } from "@/lib/client-actions";
import { burst, fireworks, sounds } from "@/lib/fx";
import {
  autoTeam,
  BECARIO,
  DUEL_COINS,
  nextFormBonus,
  placeTeam,
  resultOf,
  ROLE_BOOST,
  ROLES,
  roundWinner,
  teamStats,
  TEAM,
  type Competition,
  type Duel,
  type Form,
  type Placed,
  type Player,
} from "@/lib/equipo-rules";

const RARITY_BG: Record<string, string> = {
  oro: "linear-gradient(160deg,#fff1b8,#e0b43c 45%,#8a6510)",
  plata: "linear-gradient(160deg,#ffffff,#c4ccd8 45%,#6b7584)",
  comun: "linear-gradient(160deg,#f6d2b0,#b9773f 45%,#5e3417)",
};

const RESULT = {
  win: { label: "Victoria", color: "#34c759" },
  draw: { label: "Empate", color: "#ffd60a" },
  loss: { label: "Derrota", color: "#ff453a" },
};

/**
 * Tu Equipo, al estilo de la consola: una portada con el escenario, la competición de hoy y un solo botón;
 * tus 5 cromos de pie en el escenario; y debajo, solo los números y cómo mejorar.
 * La competición se ve a pantalla completa.
 */
export default function EquipoPanel({
  players,
  slots: s0,
  comp,
  form,
  today,
  last,
  week,
  division,
  admin,
}: {
  players: Player[];
  slots: (string | null)[];
  comp: Competition;
  form: Form;
  today: Duel | null;
  last: Duel | null;
  week: { w: number; d: number; l: number };
  division: number | null;
  admin: boolean;
}) {
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const [ids, setIds] = useState<(string | null)[]>(s0);
  const [pick, setPick] = useState<number | null>(null);
  const [saving, startSave] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const placed = placeTeam(
    ids.map((id) => (id ? (byId.get(id) ?? null) : null)),
    comp,
  );
  const stats = teamStats(placed, form);
  const fav = comp.role ? ROLES[comp.role] : null;

  function commit(next: (string | null)[]) {
    setIds(next);
    setSaved(false);
    setError(null);
    startSave(async () => {
      try {
        await saveEquipo(next);
        setSaved(true);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  function put(slot: number, id: string | null) {
    const next = [...ids];
    const from = id ? next.indexOf(id) : -1;
    // Si ya estaba en el equipo, se cambian el sitio
    if (from >= 0) next[from] = next[slot];
    next[slot] = id;
    sounds.pop();
    setPick(null);
    commit(next);
  }

  const toNext = form.next !== null ? form.next - form.lessons : 0;

  return (
    <div className="space-y-12">
      {/* Portada: la competición de hoy y tus 5 en el escenario */}
      <section className="relative overflow-hidden rounded-[32px] bg-[#070a17]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/seed/equipo/escenario.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,10,23,.82)_0%,rgba(7,10,23,.2)_45%,rgba(7,10,23,.92)_100%)]" />
        <div className="relative px-5 pb-6 pt-7 sm:px-10 sm:pb-8 sm:pt-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="cr-rise min-w-0">
              <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#5eb0ff]">
                Tu Equipo · Hoy
              </p>
              <h1 className="mt-2 text-[36px] font-bold leading-[1.04] tracking-[-0.035em] sm:text-[52px]">
                {comp.emoji} {comp.name}
              </h1>
              <p className="mt-2 text-[16px] text-white/75 sm:text-[17px]">
                {fav ? (
                  <>
                    Los <b className="text-white">{fav.plural}</b> rinden +
                    {ROLE_BOOST}.
                  </>
                ) : (
                  comp.text
                )}
              </p>
            </div>
            <DuelBox
              today={today}
              comp={comp}
              division={division}
              admin={admin}
            />
          </div>

          <div className="mx-auto mt-20 grid max-w-[780px] grid-cols-5 gap-2.5 sm:mt-32 sm:gap-5">
            {placed.map((p, i) => (
              <button
                key={i}
                onClick={() => setPick(i)}
                className="group text-left outline-none"
                aria-label={`Hueco ${i + 1}: ${p.player?.name ?? BECARIO.name}`}
              >
                <Member p={p} />
              </button>
            ))}
          </div>
          <p className="mt-5 text-center text-[13px] text-white/55">
            {error ? (
              <span className="text-[#ff6b6b]">{error}</span>
            ) : saving ? (
              "Guardando…"
            ) : saved ? (
              "Guardado ✓"
            ) : (
              "Toca un cromo para cambiarlo"
            )}
            <span className="mx-2 text-white/25">·</span>
            <button
              onClick={() => {
                sounds.shimmer();
                commit(autoTeam(players, comp).map((p) => p?.id ?? null));
              }}
              className="font-semibold text-white/85 hover:text-white"
            >
              ✨ Los mejores para hoy
            </button>
          </p>
        </div>
      </section>

      {/* Los números, sin cajas */}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-4">
        <Num
          label="Fuerza"
          value={stats.strength}
          hint={`Media ${stats.media} + química + forma`}
        />
        <Num
          label="Química"
          value={`${stats.chem}/10`}
          hint={
            stats.chemBonus
              ? `+${stats.chemBonus} de fuerza`
              : "Junta cromos de la misma familia"
          }
        />
        <Num
          label="Forma"
          value={`${form.emoji} ${form.label}`}
          hint={
            form.next !== null
              ? `${toNext} lección${toNext === 1 ? "" : "es"} más: +${nextFormBonus(form)}`
              : `${form.lessons} lecciones esta semana`
          }
          small
        />
        <Num
          label="Esta semana"
          value={`${week.w}V · ${week.d}E · ${week.l}D`}
          hint={
            last
              ? `Última: ${RESULT[resultOf(last)].label.toLowerCase()} ${last.gf}-${last.ga}`
              : "Victorias, empates y derrotas"
          }
          small
        />
      </dl>

      {/* Cómo mejorar: texto limpio, como en el inicio del juego */}
      <section className="grid gap-x-8 gap-y-6 border-t border-white/10 pt-8 sm:grid-cols-2 lg:grid-cols-4">
        <Tip title="Un rol por cromo">
          Estratega, Creativo, Vendedor, Constructor o Conector, según su
          familia de cursos. Cada día rinde más uno.
        </Tip>
        <Tip title="Termina cursos">
          Cada curso terminado te da su cromo: un miembro nuevo para tu equipo.
        </Tip>
        <Tip title="Sube de nivel">
          Las copias de los sobres suben tus cromos: +3 por nivel, +4 si es
          holográfico.
        </Tip>
        <Tip title="Aprende esta semana">
          Cuantas más lecciones completas, más en forma compite tu equipo.
        </Tip>
      </section>

      {pick !== null && (
        <Picker
          slot={pick}
          players={players}
          ids={ids}
          comp={comp}
          onPut={put}
          onClose={() => setPick(null)}
        />
      )}
    </div>
  );
}

/**
 * Ventana a pantalla completa, colgada de la página entera: el fondo del juego está desplazado
 * (transform) y lo «fijo» de dentro quedaría atrapado en él, por debajo de la barra de arriba.
 */
function Overlay({ children }: { children: React.ReactNode }) {
  return createPortal(
    <div className="game-dark">{children}</div>,
    document.body,
  );
}

function Num({
  label,
  value,
  hint,
  small,
}: {
  label: string;
  value: string | number;
  hint: string;
  small?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] font-medium text-white/55">{label}</dt>
      <dd
        className={`mt-1 font-bold leading-none tracking-[-0.02em] tabular-nums ${small ? "text-[22px] sm:text-[26px]" : "text-[34px] sm:text-[40px]"}`}
      >
        {value}
      </dd>
      <dd className="mt-1.5 truncate text-[13px] text-white/50">{hint}</dd>
    </div>
  );
}

function Tip({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-[15px] font-semibold">{title}</p>
      <p className="mt-1 text-[14px] leading-relaxed text-white/55">
        {children}
      </p>
    </div>
  );
}

/** Un miembro del equipo, de pie en el escenario. */
function Member({ p }: { p: Placed }) {
  const pl = p.player;
  const role = pl ? ROLES[pl.role] : null;
  return (
    <span className="block transition duration-300 group-hover:-translate-y-2 group-focus-visible:-translate-y-2">
      <span
        className={`relative block rounded-[14px] p-[3px] outline outline-[3px] outline-offset-[3px] outline-transparent transition sm:rounded-[18px] sm:p-1 ${p.boost ? "shadow-[0_0_40px_rgba(52,199,89,.55)]" : "shadow-[0_24px_40px_-10px_rgba(0,0,0,.7)]"} ${pl?.holo ? "ring-2 ring-[#bf5af2]" : ""} group-hover:outline-white group-focus-visible:outline-white`}
        style={{
          background: pl
            ? (RARITY_BG[pl.rarity] ?? RARITY_BG.comun)
            : "linear-gradient(160deg,#5d6270,#2a2e38)",
        }}
      >
        <span className="relative block aspect-[3/4] overflow-hidden rounded-[11px] bg-[#0b1640] sm:rounded-[14px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pl?.image ?? BECARIO.image}
            alt=""
            className={`h-full w-full object-cover object-top ${pl ? "" : "opacity-70 grayscale"}`}
          />
          <span
            className={`absolute left-1 top-1 rounded-md px-1 text-[13px] font-bold leading-tight tabular-nums sm:left-1.5 sm:top-1.5 sm:bg-black/65 sm:text-[18px] sm:text-white ${p.boost ? "bg-[#34c759] text-[#062b12]" : "bg-black/65 text-white"}`}
          >
            {p.rating}
          </span>
          {p.boost > 0 && (
            <span className="absolute right-1.5 top-1.5 hidden rounded-md bg-[#34c759] px-1 text-[12px] font-bold leading-tight text-[#062b12] sm:block">
              +{p.boost}
            </span>
          )}
          {role && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={role.icon}
              alt={role.name}
              title={role.name}
              className="absolute bottom-1 right-1 h-5 w-5 rounded-md sm:bottom-1.5 sm:right-1.5 sm:h-7 sm:w-7 sm:rounded-lg"
            />
          )}
        </span>
      </span>
      <span className="mt-2 block truncate text-center text-[11px] font-semibold text-white/85 sm:text-[14px]">
        {pl?.name ?? BECARIO.name}
      </span>
      <span className="hidden truncate text-center text-[12px] text-white/45 sm:block">
        {role ? role.name : "Sin cromo"}
      </span>
    </span>
  );
}

/** Elegir quién está en un hueco del equipo. */
function Picker({
  slot,
  players,
  ids,
  comp,
  onPut,
  onClose,
}: {
  slot: number;
  players: Player[];
  ids: (string | null)[];
  comp: Competition;
  onPut: (slot: number, id: string | null) => void;
  onClose: () => void;
}) {
  const cur = ids[slot];
  const score = (p: Player) =>
    p.rating + (comp.role === p.role ? ROLE_BOOST : 0);
  const list = [...players].sort((a, b) => score(b) - score(a));
  return (
    <Overlay>
      <div
        className="fixed inset-0 z-[200] flex items-end justify-center bg-black/70 backdrop-blur-md sm:items-center sm:p-6"
        onClick={onClose}
      >
        <div
          className="max-h-[80vh] w-full max-w-[520px] overflow-hidden rounded-t-[28px] bg-[#0d1124] text-white ring-1 ring-white/10 sm:rounded-[28px]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-3 px-6 pb-3 pt-6">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-white/55">
                Para hoy: {comp.emoji} {comp.name}
              </p>
              <h3 className="text-[22px] font-bold tracking-[-0.02em]">
                ¿Quién sale al escenario?
              </h3>
            </div>
            <button
              onClick={onClose}
              className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[18px] hover:bg-white/20"
              aria-label="Cerrar"
            >
              ×
            </button>
          </div>
          <ul className="max-h-[60vh] overflow-y-auto px-3 pb-3">
            {list.length === 0 && (
              <li className="p-4 text-[15px] text-white/70">
                Aún no tienes cromos. Termina tu primer curso y tendrás a tu
                primer miembro.
              </li>
            )}
            {list.map((p) => {
              const at = ids.indexOf(p.id);
              const role = ROLES[p.role];
              const boost = comp.role === p.role;
              return (
                <li key={p.id}>
                  <button
                    disabled={p.id === cur}
                    onClick={() => onPut(slot, p.id)}
                    className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition hover:bg-white/[.08] disabled:opacity-45"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.image ?? BECARIO.image}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-xl object-cover object-top"
                      style={{ background: RARITY_BG[p.rarity] }}
                    />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[15px] font-semibold">
                        {p.name}
                      </b>
                      <span className="text-[13px] text-white/50">
                        {role.name} · nivel {p.level}
                        {p.holo ? " · holo" : ""}
                        {at >= 0
                          ? p.id === cur
                            ? " · está aquí"
                            : " · se cambian el sitio"
                          : ""}
                      </span>
                    </span>
                    <span className="text-right">
                      <b className="block text-[20px] font-bold tabular-nums">
                        {score(p)}
                      </b>
                      {boost && (
                        <span className="text-[11px] font-semibold text-[#34c759]">
                          +{ROLE_BOOST} hoy
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
            {cur && (
              <li>
                <button
                  onClick={() => onPut(slot, null)}
                  className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left text-white/60 hover:bg-white/[.08]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={BECARIO.image}
                    alt=""
                    className="h-12 w-12 rounded-xl object-cover object-top opacity-70 grayscale"
                  />
                  <span className="flex-1">
                    Sacar del equipo (entra un becario, {BECARIO.rating})
                  </span>
                </button>
              </li>
            )}
          </ul>
        </div>
      </div>
    </Overlay>
  );
}

/** El botón de competir en la portada y la competición a pantalla completa, ronda a ronda. */
function DuelBox({
  today,
  comp,
  division,
  admin,
}: {
  today: Duel | null;
  comp: Competition;
  division: number | null;
  admin: boolean;
}) {
  const [duel, setDuel] = useState<Duel | null>(today);
  const [shown, setShown] = useState(today ? TEAM : 0);
  const [live, setLive] = useState(false);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const mult = comp.role === null ? 2 : 1;

  function run(d: Duel) {
    setDuel(d);
    setShown(0);
    setLive(true);
    setOpen(true);
    sounds.riser(1);
  }

  // Una ronda cada segundo y medio; al acabar, el resultado
  useEffect(() => {
    if (!live || !duel) return;
    let n = 0;
    const t = setInterval(() => {
      n++;
      setShown(n);
      const w = roundWinner(duel.rounds[n - 1]);
      if (w === "me") {
        sounds.correct();
        if (boardRef.current)
          burst(boardRef.current, {
            count: 18,
            emoji: ["⭐", "✨"],
            spread: 110,
          });
      } else if (w === "rival") sounds.wrong();
      else sounds.pop();
      if (n >= duel.rounds.length) {
        clearInterval(t);
        setTimeout(() => {
          setLive(false);
          const r = resultOf(duel);
          if (r === "win") {
            sounds.fanfare();
            fireworks(4);
          } else if (r === "draw") sounds.done();
          if (duel.coins) setTimeout(() => sounds.coins(), 500);
          // Ahora sí: el marcador de la semana y las monedas (antes, destriparían el resultado)
          router.refresh();
        }, 700);
      }
    }, 1500);
    return () => clearInterval(t);
  }, [live, duel, router]);

  // Cerrar con Escape cuando ya ha acabado
  useEffect(() => {
    if (!open || live) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, live]);

  function play() {
    setError(null);
    start(async () => {
      try {
        const r = await playDuel();
        run(r.duel);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  const res = duel && !live ? RESULT[resultOf(duel)] : null;

  return (
    <>
      {/* En la portada: el botón, o el resultado de hoy */}
      {duel && res ? (
        <div className="cr-rise shrink-0 sm:text-right">
          <p
            className="text-[30px] font-bold leading-none tracking-[-0.02em] sm:text-[34px]"
            style={{ color: res.color }}
          >
            {res.label} {duel.gf}-{duel.ga}
          </p>
          <p className="mt-1.5 text-[14px] text-white/65">
            contra {duel.rival.name}
            {duel.coins ? ` · +${duel.coins} monedas` : ""}
          </p>
          <button
            onClick={() => run(duel)}
            className="mt-2 text-[14px] font-semibold text-white/80 hover:text-white"
          >
            ↺ Ver otra vez
          </button>
        </div>
      ) : (
        <div className="shrink-0 sm:text-right">
          <button
            onClick={play}
            disabled={pending || live}
            className="game-cta inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-[17px] font-bold shadow-[0_12px_40px_rgba(255,255,255,.22)] transition hover:scale-[1.03] disabled:opacity-60"
          >
            {pending ? "Saliendo al escenario…" : "Competir"}{" "}
            <span aria-hidden>›</span>
          </button>
          <p className="mt-2 text-[13px] text-white/60">
            {admin
              ? "Sin monedas: eres administrador"
              : `División ${division} · victoria +${DUEL_COINS.win * mult} monedas${mult > 1 ? " (doble)" : ""}`}
          </p>
          {error && <p className="mt-1 text-[13px] text-[#ff6b6b]">{error}</p>}
        </div>
      )}

      {/* La competición, a pantalla completa */}
      {open && duel && (
        <DuelScreen
          boardRef={boardRef}
          duel={duel}
          shown={shown}
          live={live}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function DuelScreen({
  boardRef,
  duel,
  shown,
  live,
  onClose,
}: {
  boardRef: React.RefObject<HTMLDivElement | null>;
  duel: Duel;
  shown: number;
  live: boolean;
  onClose: () => void;
}) {
  const rounds = duel.rounds.slice(0, shown);
  const gf = rounds.filter((r) => roundWinner(r) === "me").length;
  const ga = rounds.filter((r) => roundWinner(r) === "rival").length;
  const done = shown >= duel.rounds.length && !live;
  const res = RESULT[resultOf(duel)];
  return (
    <Overlay>
      <div
        className="fixed inset-0 z-[200] overflow-y-auto bg-[#05070f]/95 text-white backdrop-blur-xl"
        role="dialog"
        aria-label={`${duel.comp}: la competición`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/seed/equipo/escenario.jpg"
          alt=""
          className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-20"
        />
        <div
          ref={boardRef}
          className="relative mx-auto flex min-h-full max-w-[640px] flex-col justify-center px-5 py-8"
        >
          <p className="text-center text-[13px] font-semibold uppercase tracking-[.22em] text-[#5eb0ff]">
            {duel.comp} ·{" "}
            {done
              ? "Resultado"
              : `Ronda ${Math.min(shown + 1, TEAM)} de ${TEAM}`}
          </p>

          <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <Side name="Tu Equipo" crest={null} power={duel.me} />
            <p className="text-[56px] font-bold leading-none tracking-[-0.03em] tabular-nums sm:text-[68px]">
              {gf}
              <span className="mx-2 text-white/30">-</span>
              {ga}
            </p>
            <Side
              name={duel.rival.name}
              crest={duel.rival.crest}
              power={duel.them}
            />
          </div>

          <ol className="mt-6 min-h-[120px] divide-y divide-white/10">
            {rounds.map((x) => {
              const w = roundWinner(x);
              return (
                <li
                  key={x.n}
                  className="cr-rise grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-2.5"
                >
                  <Fighter
                    name={x.me.name}
                    image={x.me.image}
                    text={x.me.text}
                    pts={x.me.pts}
                    win={w === "me"}
                    color="#34c759"
                  />
                  <span className="text-[12px] font-semibold text-white/35">
                    R{x.n}
                  </span>
                  <Fighter
                    name={x.rival.name}
                    image={x.rival.image}
                    text={x.rival.text}
                    pts={x.rival.pts}
                    win={w === "rival"}
                    color="#ff6b6b"
                    right
                  />
                </li>
              );
            })}
            {rounds.length === 0 && (
              <li className="py-6 text-center text-[15px] text-white/45">
                Suben al escenario…
              </li>
            )}
          </ol>

          {done && (
            <div className="cr-rise mt-6 text-center">
              <p
                className="text-[44px] font-bold leading-none tracking-[-0.03em]"
                style={{ color: res.color }}
              >
                {res.label}
              </p>
              <p className="mt-2 text-[16px] text-white/70">
                {duel.coins ? `+${duel.coins} monedas · ` : ""}Mañana, otra
                competición.
              </p>
              <button
                onClick={onClose}
                className="game-cta mt-5 rounded-full px-10 py-3.5 text-[17px] font-bold"
              >
                Seguir
              </button>
            </div>
          )}
        </div>
      </div>
    </Overlay>
  );
}

function Side({
  name,
  crest,
  power,
}: {
  name: string;
  crest: string | null;
  power: number;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      {crest ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={crest}
          alt=""
          className="h-14 w-14 rounded-[18px] object-cover shadow-[0_12px_30px_rgba(0,0,0,.5)] sm:h-16 sm:w-16"
        />
      ) : (
        <span className="grid h-14 w-14 place-items-center rounded-[18px] bg-[linear-gradient(135deg,#5b2be0,#0a84ff)] text-[26px] shadow-[0_12px_30px_rgba(0,0,0,.5)] sm:h-16 sm:w-16">
          🏆
        </span>
      )}
      <b className="mt-2 line-clamp-2 text-[14px] font-semibold leading-tight">
        {name}
      </b>
      <span className="text-[12px] text-white/50">Fuerza {power}</span>
    </div>
  );
}

function Fighter({
  name,
  image,
  text,
  pts,
  win,
  color,
  right,
}: {
  name: string;
  image: string | null;
  text: string;
  pts: number;
  win: boolean;
  color: string;
  right?: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 items-center gap-2.5 ${right ? "flex-row-reverse text-right" : ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image ?? BECARIO.image}
        alt=""
        className={`h-10 w-10 shrink-0 rounded-xl object-cover object-top ${win ? "" : "opacity-60"}`}
      />
      <span className="min-w-0 flex-1 leading-tight">
        <b
          className="block truncate text-[13px] font-semibold"
          style={win ? { color } : undefined}
        >
          {name}
        </b>
        <span className="block truncate text-[12px] text-white/50">{text}</span>
      </span>
      <b
        className="text-[20px] font-bold tabular-nums"
        style={{ color: win ? color : "rgba(255,255,255,.45)" }}
      >
        {pts}
      </b>
    </div>
  );
}
