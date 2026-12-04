"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { playDuel, saveEquipo } from "@/lib/client-actions";
import { fireworks, sounds } from "@/lib/fx";
import {
  autoTeam,
  BECARIO,
  DUEL_COINS,
  nextFormBonus,
  placeTeam,
  RESULT_TEXT,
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

/**
 * Tu Equipo, minimalista como la consola: una portada con el escenario, la competición de hoy,
 * un solo botón y tus 5 cromos (imagen, nota y nombre). Debajo, tres números. Nada más.
 */
export default function EquipoPanel({
  players,
  slots: s0,
  comp,
  form,
  today,
  week,
  division,
  admin,
}: {
  players: Player[];
  slots: (string | null)[];
  comp: Competition;
  form: Form;
  today: Duel | null;
  week: { w: number; d: number; l: number };
  division: number | null;
  admin: boolean;
}) {
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const [ids, setIds] = useState<(string | null)[]>(s0);
  const [pick, setPick] = useState<number | null>(null);
  const [saving, startSave] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const placed = placeTeam(
    ids.map((id) => (id ? byId.get(id) ?? null : null)),
    comp,
  );
  const stats = teamStats(placed, form);
  const fav = comp.role ? ROLES[comp.role] : null;

  function commit(next: (string | null)[]) {
    setIds(next);
    setError(null);
    startSave(async () => {
      try {
        await saveEquipo(next);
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

  const played = week.w + week.d + week.l;
  const toNext = form.next !== null ? form.next - form.lessons : 0;

  return (
    <div className="space-y-12">
      <section className="relative overflow-hidden rounded-[32px] bg-[#070a17]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/seed/equipo/escenario.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,10,23,.85)_0%,rgba(7,10,23,.25)_45%,rgba(7,10,23,.9)_100%)]" />
        <div className="relative px-5 pb-8 pt-8 sm:px-10 sm:pb-10 sm:pt-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="cr-rise min-w-0">
              <p className="text-[14px] font-medium text-white/60">Tu Equipo · hoy</p>
              <h1 className="mt-1 text-[36px] font-bold leading-[1.04] tracking-[-0.035em] sm:text-[52px]">{comp.name}</h1>
              <p className="mt-2 text-[16px] text-white/65">{fav ? `Hoy rinden más los ${fav.plural}.` : "Hoy cuenta el equipo entero. Premio doble."}</p>
            </div>
            <DuelBox today={today} comp={comp} division={division} admin={admin} />
          </div>

          <div className="mx-auto mt-20 grid max-w-[720px] grid-cols-5 gap-3 sm:mt-32 sm:gap-6">
            {placed.map((p, i) => (
              <button key={i} onClick={() => setPick(i)} className="group outline-none" aria-label={`Cambiar a ${p.player?.name ?? BECARIO.name}`}>
                <Member p={p} />
              </button>
            ))}
          </div>

          <p className="mt-6 text-center text-[14px] text-white/55">
            {error ? (
              <span className="text-[#ff6b6b]">{error}</span>
            ) : (
              <button
                onClick={() => {
                  sounds.shimmer();
                  commit(autoTeam(players, comp).map((p) => p?.id ?? null));
                }}
                disabled={saving}
                className="font-medium text-white/70 hover:text-white"
              >
                {saving ? "Guardando…" : "Poner a los mejores para hoy"}
              </button>
            )}
          </p>
        </div>
      </section>

      <dl className="grid grid-cols-3 gap-6">
        <Num label="Fuerza" value={stats.strength} />
        <Num label="Forma" value={form.label} hint={form.next !== null ? `${toNext} lección${toNext === 1 ? "" : "es"} más para +${nextFormBonus(form)}` : undefined} />
        <Num label="Esta semana" value={`${week.w} ${week.w === 1 ? "ganada" : "ganadas"}`} hint={played ? `de ${played}` : undefined} />
      </dl>

      {pick !== null && <Picker slot={pick} players={players} ids={ids} comp={comp} onPut={put} onClose={() => setPick(null)} />}
    </div>
  );
}

/**
 * Ventana a pantalla completa, colgada de la página entera: el fondo del juego está desplazado
 * (transform) y lo «fijo» de dentro quedaría atrapado en él, por debajo de la barra de arriba.
 */
function Overlay({ children }: { children: React.ReactNode }) {
  return createPortal(<div className="game-dark">{children}</div>, document.body);
}

function Num({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-white/50">{label}</dt>
      <dd className="mt-1 truncate text-[24px] font-semibold leading-tight tracking-[-0.02em] tabular-nums sm:text-[30px]">{value}</dd>
      {hint && <dd className="mt-0.5 truncate text-[13px] text-white/45">{hint}</dd>}
    </div>
  );
}

/** Un cromo en el escenario: su imagen, su nota y su nombre. */
function Member({ p }: { p: Placed }) {
  const pl = p.player;
  return (
    <span className="block transition duration-300 group-hover:-translate-y-2 group-focus-visible:-translate-y-2">
      <span
        className="relative block rounded-[14px] p-[3px] shadow-[0_24px_40px_-12px_rgba(0,0,0,.7)] outline outline-[3px] outline-offset-[3px] outline-transparent transition group-hover:outline-white group-focus-visible:outline-white sm:rounded-[18px] sm:p-1"
        style={{ background: pl ? RARITY_BG[pl.rarity] ?? RARITY_BG.comun : "linear-gradient(160deg,#5d6270,#2a2e38)" }}
      >
        <span className="relative block aspect-[3/4] overflow-hidden rounded-[11px] bg-[#0b1640] sm:rounded-[14px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pl?.image ?? BECARIO.image} alt="" className={`h-full w-full object-cover object-top ${pl ? "" : "opacity-60 grayscale"}`} />
        </span>
      </span>
      <span className="mt-2.5 block text-center text-[18px] font-semibold leading-none tabular-nums sm:text-[24px]" style={p.boost ? { color: "#34c759" } : undefined}>
        {p.rating}
      </span>
      <span className="mt-1 block truncate text-center text-[11px] text-white/60 sm:text-[13px]">{pl?.name ?? BECARIO.name}</span>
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
  const score = (p: Player) => p.rating + (comp.role === p.role ? ROLE_BOOST : 0);
  const list = [...players].sort((a, b) => score(b) - score(a));
  return (
    <Overlay>
      <div className="fixed inset-0 z-[200] flex items-end justify-center bg-black/70 backdrop-blur-md sm:items-center sm:p-6" onClick={onClose}>
        <div className="max-h-[80vh] w-full max-w-[480px] overflow-hidden rounded-t-[28px] bg-[#0d1124] text-white sm:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between px-6 pb-2 pt-6">
            <h3 className="text-[22px] font-bold tracking-[-0.02em]">Elige un cromo</h3>
            <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[18px] hover:bg-white/20" aria-label="Cerrar">
              ×
            </button>
          </div>
          <ul className="max-h-[62vh] overflow-y-auto px-3 pb-3">
            {list.length === 0 && <li className="p-4 text-[15px] text-white/70">Aún no tienes cromos. Termina tu primer curso y tendrás el primero.</li>}
            {list.map((p) => (
              <li key={p.id}>
                <button disabled={p.id === cur} onClick={() => onPut(slot, p.id)} className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition hover:bg-white/[.08] disabled:opacity-40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image ?? BECARIO.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover object-top" style={{ background: RARITY_BG[p.rarity] }} />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[15px] font-semibold">{p.name}</b>
                    <span className="text-[13px] text-white/45">{ROLES[p.role].name}</span>
                  </span>
                  <b className="text-[20px] font-semibold tabular-nums" style={comp.role === p.role ? { color: "#34c759" } : undefined}>
                    {score(p)}
                  </b>
                </button>
              </li>
            ))}
            {cur && (
              <li>
                <button onClick={() => onPut(slot, null)} className="w-full rounded-2xl p-3 text-left text-[14px] text-white/50 hover:bg-white/[.08]">
                  Dejar el hueco libre
                </button>
              </li>
            )}
          </ul>
        </div>
      </div>
    </Overlay>
  );
}

/** El botón de competir y la competición a pantalla completa, ronda a ronda. */
function DuelBox({ today, comp, division, admin }: { today: Duel | null; comp: Competition; division: number | null; admin: boolean }) {
  const [duel, setDuel] = useState<Duel | null>(today);
  const [shown, setShown] = useState(today ? TEAM : 0);
  const [live, setLive] = useState(false);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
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
      if (w === "me") sounds.correct();
      else if (w === "rival") sounds.wrong();
      else sounds.pop();
      if (n >= duel.rounds.length) {
        clearInterval(t);
        setTimeout(() => {
          setLive(false);
          const r = resultOf(duel);
          if (r === "win") {
            sounds.fanfare();
            fireworks(3);
          } else if (r === "draw") sounds.done();
          if (duel.coins) setTimeout(() => sounds.coins(), 500);
          // Ahora sí: las monedas y lo de la semana (antes, destriparían el resultado)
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

  return (
    <>
      {duel && !live ? (
        <div className="cr-rise shrink-0 sm:text-right">
          <p className="text-[28px] font-bold leading-none tracking-[-0.02em] sm:text-[32px]">{RESULT_TEXT[resultOf(duel)]}</p>
          <p className="mt-2 text-[14px] text-white/55">{duel.coins ? `+${duel.coins} monedas · ` : ""}Mañana, otra competición</p>
          <button onClick={() => run(duel)} className="mt-1 text-[14px] font-medium text-white/70 hover:text-white">
            Ver otra vez
          </button>
        </div>
      ) : (
        <div className="shrink-0 sm:text-right">
          <button
            onClick={play}
            disabled={pending || live}
            className="game-cta rounded-full px-9 py-3.5 text-[17px] font-semibold shadow-[0_12px_40px_rgba(255,255,255,.2)] transition hover:scale-[1.03] disabled:opacity-60"
          >
            {pending ? "Un momento…" : "Competir"}
          </button>
          <p className="mt-2 text-[13px] text-white/50">{admin ? "Sin monedas: eres administrador" : `División ${division} · +${DUEL_COINS.win * mult} monedas si ganas`}</p>
          {error && <p className="mt-1 text-[13px] text-[#ff6b6b]">{error}</p>}
        </div>
      )}

      {open && duel && <DuelScreen duel={duel} shown={shown} live={live} onClose={() => setOpen(false)} />}
    </>
  );
}

/** La competición, a pantalla completa: ronda a ronda, solo nombres y puntos. */
function DuelScreen({ duel, shown, live, onClose }: { duel: Duel; shown: number; live: boolean; onClose: () => void }) {
  const rounds = duel.rounds.slice(0, shown);
  const done = shown >= duel.rounds.length && !live;
  return (
    <Overlay>
      <div className="fixed inset-0 z-[200] overflow-y-auto bg-[#05070f]/95 text-white backdrop-blur-xl" role="dialog" aria-label={duel.comp}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/seed/equipo/escenario.jpg" alt="" className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-15" />
        <div className="relative mx-auto flex min-h-full max-w-[560px] flex-col justify-center px-6 py-10">
          <p className="text-center text-[14px] text-white/50">{duel.comp}</p>
          <p className="mt-2 text-center text-[40px] font-bold leading-none tracking-[-0.03em] sm:text-[52px]">
            {done ? RESULT_TEXT[resultOf(duel)] : `Ronda ${Math.min(shown + 1, TEAM)} de ${TEAM}`}
          </p>
          <p className="mt-3 text-center text-[15px] text-white/50">Tu Equipo contra {duel.rival.name}</p>

          <ol className="mt-10 min-h-[260px] space-y-1">
            {rounds.map((x) => {
              const w = roundWinner(x);
              return (
                <li key={x.n} className="cr-rise grid grid-cols-[1fr_auto_auto_1fr] items-center gap-4 py-2 text-[15px]">
                  <span className={`truncate ${w === "me" ? "font-semibold text-white" : "text-white/40"}`}>{x.me.name}</span>
                  <span className={`w-8 text-right tabular-nums ${w === "me" ? "font-semibold text-white" : "text-white/40"}`}>{x.me.pts}</span>
                  <span className={`w-8 tabular-nums ${w === "rival" ? "font-semibold text-white" : "text-white/40"}`}>{x.rival.pts}</span>
                  <span className={`truncate text-right ${w === "rival" ? "font-semibold text-white" : "text-white/40"}`}>{duel.rival.user ? x.rival.name : ""}</span>
                </li>
              );
            })}
          </ol>

          <div className={`mt-8 text-center transition-opacity duration-500 ${done ? "opacity-100" : "pointer-events-none opacity-0"}`}>
            <p className="text-[16px] text-white/60">{duel.coins ? `+${duel.coins} monedas` : "Mañana, otra competición"}</p>
            <button onClick={onClose} className="game-cta mt-5 rounded-full px-10 py-3.5 text-[17px] font-semibold">
              Seguir
            </button>
          </div>
        </div>
      </div>
    </Overlay>
  );
}
