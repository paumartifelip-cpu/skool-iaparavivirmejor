"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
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
  ROLE_IDS,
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
  win: { label: "¡Victoria!", short: "V", color: "#34c759" },
  draw: { label: "Empate", short: "E", color: "#ffd60a" },
  loss: { label: "Derrota", short: "D", color: "#ff453a" },
};

export default function EquipoPanel({
  players,
  slots: s0,
  comp,
  form,
  today,
  recent,
  division,
  admin,
}: {
  players: Player[];
  slots: (string | null)[];
  comp: Competition;
  form: Form;
  today: Duel | null;
  recent: Duel[];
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
    ids.map((id) => (id ? byId.get(id) ?? null : null)),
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

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section className="space-y-4 lg:col-start-1 lg:row-span-2 lg:row-start-1">
        {/* La competición de hoy */}
        <div className="flex items-center gap-4 rounded-[24px] bg-[linear-gradient(135deg,rgba(91,43,224,.45),rgba(10,132,255,.25))] p-4 ring-1 ring-white/15 sm:p-5">
          {fav ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fav.icon} alt="" className="h-16 w-16 shrink-0 rounded-[18px] shadow-[0_10px_24px_rgba(0,0,0,.4)] sm:h-20 sm:w-20" />
          ) : (
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[18px] bg-[linear-gradient(135deg,#ffd60a,#ff9f0a)] text-[34px] sm:h-20 sm:w-20">🏆</span>
          )}
          <div className="min-w-0">
            <p className="text-[12px] font-semibold uppercase tracking-[.2em] text-[#9fc9ff]">La competición de hoy</p>
            <p className="text-[22px] font-bold leading-tight tracking-[-0.02em] sm:text-[26px]">
              {comp.emoji} {comp.name}
            </p>
            <p className="text-[14px] text-white/75">
              {comp.text}
              {fav && (
                <>
                  {" "}
                  Los <b style={{ color: fav.color }}>{fav.plural}</b> rinden +{ROLE_BOOST}.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Los números del equipo */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat big label="Media hoy" value={stats.media} hint={`${players.length} cromo${players.length === 1 ? "" : "s"} en tu álbum`} />
          <Stat label="Química" value={`${stats.chem}/10`} hint={`+${stats.chemBonus} de fuerza`} />
          <Stat label="Forma" value={`${form.emoji} ${form.label}`} hint={`${form.lessons} lecciones esta semana · +${form.bonus}`} small />
          <Stat label="Fuerza" value={stats.strength} hint="media + química + forma" accent />
        </div>

        {/* El escenario con tus 5 */}
        <div className="relative overflow-hidden rounded-[28px] ring-1 ring-white/15 shadow-[0_30px_80px_-30px_rgba(0,0,0,.8)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/seed/equipo/escenario.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,10,23,.25),rgba(7,10,23,.65))]" />
          <div className="relative p-3 pt-24 sm:p-6 sm:pt-40">
            <div className="grid grid-cols-5 gap-2 sm:gap-4">
              {placed.map((p, i) => (
                <button key={i} onClick={() => setPick(i)} className="group" aria-label={`Hueco ${i + 1}: ${p.player?.name ?? BECARIO.name}`}>
                  <Member p={p} />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              sounds.shimmer();
              commit(autoTeam(players, comp).map((p) => p?.id ?? null));
            }}
            className="rounded-full bg-white/10 px-4 py-2 text-[14px] font-semibold ring-1 ring-white/15 hover:bg-white/15"
          >
            ✨ Los mejores para hoy
          </button>
          <span className="text-[13px] text-white/50">{saving ? "Guardando…" : saved ? "Guardado ✓" : "Toca un miembro para cambiarlo"}</span>
          {error && <span className="text-[13px] text-[#ff6b6b]">{error}</span>}
        </div>

        {/* Los roles */}
        <div className="grid grid-cols-5 gap-2">
          {ROLE_IDS.map((r) => (
            <div key={r} className={`rounded-2xl p-2 text-center ring-1 ${comp.role === r ? "bg-white/15 ring-white/40" : "bg-white/[.05] ring-white/10"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ROLES[r].icon} alt="" className="mx-auto h-10 w-10 rounded-xl sm:h-12 sm:w-12" />
              <p className="mt-1 truncate text-[11.5px] font-semibold sm:text-[13px]">{ROLES[r].name}</p>
              {comp.role === r && <p className="text-[10.5px] font-bold text-[#34c759]">+{ROLE_BOOST} hoy</p>}
            </div>
          ))}
        </div>
        <p className="text-[13px] text-white/55">
          Cada cromo tiene un rol según su familia de cursos. Cada día hay una competición distinta y en ella un rol rinde más: cambia a tus 5 según el día. Si juntas cromos de la misma familia, sube la química.
        </p>
      </section>

      <div className="order-first lg:order-none lg:col-start-2 lg:row-start-1">
        <DuelCard today={today} comp={comp} division={division} admin={admin} strength={stats.strength} />
      </div>
      <aside className="space-y-4 lg:col-start-2 lg:row-start-2">
        {form.next !== null && (
          <div className="rounded-[22px] bg-[linear-gradient(135deg,rgba(10,132,255,.25),rgba(139,92,246,.2))] p-4 ring-1 ring-white/10">
            <p className="text-[15px] font-bold">💪 Entrena a tu equipo</p>
            <p className="mt-1 text-[14px] text-white/75">
              Completa {form.next - form.lessons} lección{form.next - form.lessons === 1 ? "" : "es"} más esta semana y tu equipo compite con +{nextFormBonus(form)} de forma.
            </p>
          </div>
        )}
        <div className="rounded-[22px] bg-white/[.06] p-4 ring-1 ring-white/10">
          <p className="text-[15px] font-bold">📈 Cómo mejorar tu equipo</p>
          <ul className="mt-2 space-y-1.5 text-[14px] text-white/75">
            <li>🎴 Termina un curso: ganas su cromo para tu equipo.</li>
            <li>⬆️ Sube tus cromos de nivel con copias de los sobres: +3 por nivel.</li>
            <li>🌈 Aprueba todos los tests de un curso: su cromo es holográfico, +4.</li>
            <li>🧪 Junta cromos de la misma familia: más química.</li>
          </ul>
        </div>
        {recent.length > 0 && (
          <div className="rounded-[22px] bg-white/[.06] p-4 ring-1 ring-white/10">
            <p className="mb-2 text-[15px] font-bold">Últimas competiciones</p>
            <ul className="space-y-1.5">
              {recent.map((m) => {
                const r = RESULT[resultOf(m)];
                return (
                  <li key={m.day} className="flex items-center gap-3 text-[14px]">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-[12px] font-black text-[#070a17]" style={{ background: r.color }}>
                      {r.short}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-white/80">
                      {m.comp} · {m.rival.name}
                    </span>
                    <b className="tabular-nums">
                      {m.gf}-{m.ga}
                    </b>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </aside>

      {pick !== null && <Picker slot={pick} players={players} ids={ids} comp={comp} onPut={put} onClose={() => setPick(null)} />}
    </div>
  );
}

function Stat({ label, value, hint, big, accent, small }: { label: string; value: string | number; hint: string; big?: boolean; accent?: boolean; small?: boolean }) {
  return (
    <div
      className={`rounded-[20px] p-3.5 ring-1 ${accent ? "bg-[linear-gradient(135deg,#0a84ff,#5b2be0)] ring-white/20" : big ? "bg-[linear-gradient(135deg,rgba(255,214,10,.25),rgba(255,159,10,.12))] ring-[#ffd60a]/30" : "bg-white/[.06] ring-white/10"}`}
    >
      <p className="text-[12px] font-semibold uppercase tracking-[.18em] text-white/60">{label}</p>
      <p className={`mt-0.5 font-black leading-none tracking-[-0.02em] tabular-nums ${small ? "text-[19px] leading-tight" : "text-[32px]"}`}>{big ? `⭐ ${value}` : value}</p>
      <p className="mt-1 truncate text-[12px] text-white/55">{hint}</p>
    </div>
  );
}

/** Un miembro del equipo, de pie en su atril. */
function Member({ p }: { p: Placed }) {
  const pl = p.player;
  const role = pl ? ROLES[pl.role] : null;
  return (
    <span className="block transition group-hover:-translate-y-1.5">
      <span
        className={`relative block overflow-hidden rounded-[14px] p-[3px] shadow-[0_14px_30px_rgba(0,0,0,.55)] sm:rounded-[18px] sm:p-1 ${pl?.holo ? "ring-2 ring-[#bf5af2]" : ""} ${p.boost ? "shadow-[0_0_30px_rgba(52,199,89,.6)]" : ""}`}
        style={{ background: pl ? RARITY_BG[pl.rarity] ?? RARITY_BG.comun : "linear-gradient(160deg,#5d6270,#2a2e38)" }}
      >
        <span className="relative block aspect-[3/4] overflow-hidden rounded-[11px] bg-[#0b1640] sm:rounded-[14px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pl?.image ?? BECARIO.image} alt="" className={`h-full w-full object-cover object-top ${pl ? "" : "opacity-75 grayscale"}`} />
          <span className="absolute left-1 top-1 rounded-md bg-black/70 px-1 text-[13px] font-black leading-tight text-white tabular-nums sm:text-[18px]">{p.rating}</span>
          {p.boost > 0 && <span className="absolute right-1 top-1 rounded-md bg-[#34c759] px-1 text-[10px] font-bold leading-tight text-[#062b12] sm:text-[12px]">+{p.boost}</span>}
          {role && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={role.icon} alt={role.name} title={role.name} className="absolute bottom-1 right-1 h-5 w-5 rounded-md shadow sm:h-8 sm:w-8 sm:rounded-lg" />
          )}
        </span>
        <span className="block truncate px-0.5 pt-0.5 text-center text-[10px] font-bold leading-tight text-[#1a1206] sm:text-[13px]">{pl?.name ?? BECARIO.name}</span>
        <span className="flex justify-center gap-0.5 pb-0.5">
          {[0, 1].map((k) => (
            <span key={k} className={`h-1.5 w-1.5 rounded-full ${k < p.chem ? "bg-[#1f9d55]" : "bg-black/25"}`} />
          ))}
        </span>
      </span>
      <span className="mx-auto mt-1.5 block h-2 w-4/5 rounded-[50%] bg-[radial-gradient(ellipse,rgba(120,180,255,.7),transparent_70%)]" />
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
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div className="max-h-[80vh] w-full max-w-[520px] overflow-hidden rounded-t-[28px] bg-[#0d1330] text-white ring-1 ring-white/15 sm:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-white/10 p-5">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">
              Para hoy: {comp.emoji} {comp.name}
            </p>
            <h3 className="text-[20px] font-bold">¿Quién entra en tu equipo?</h3>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[18px] hover:bg-white/20" aria-label="Cerrar">
            ×
          </button>
        </div>
        <ul className="max-h-[60vh] space-y-1.5 overflow-y-auto p-3">
          {list.length === 0 && <li className="p-4 text-[15px] text-white/70">Aún no tienes cromos. Termina tu primer curso y tendrás a tu primer miembro.</li>}
          {list.map((p) => {
            const at = ids.indexOf(p.id);
            const role = ROLES[p.role];
            const boost = comp.role === p.role;
            return (
              <li key={p.id}>
                <button disabled={p.id === cur} onClick={() => onPut(slot, p.id)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-white/10 disabled:opacity-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image ?? BECARIO.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover object-top" style={{ background: RARITY_BG[p.rarity] }} />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[15px]">{p.name}</b>
                    <span className="text-[12.5px] text-white/55">
                      {role.emoji} {role.name} · nivel {p.level}
                      {p.holo ? " · 🌈" : ""}
                      {at >= 0 ? (p.id === cur ? " · está aquí" : " · ya en el equipo (se cambian)") : ""}
                    </span>
                  </span>
                  <span className="text-right">
                    <b className="block text-[20px] font-black tabular-nums">{score(p)}</b>
                    {boost && <span className="text-[11px] font-bold text-[#34c759]">+{ROLE_BOOST} hoy</span>}
                  </span>
                </button>
              </li>
            );
          })}
          {cur && (
            <li>
              <button onClick={() => onPut(slot, null)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left text-white/70 hover:bg-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={BECARIO.image} alt="" className="h-12 w-12 rounded-xl object-cover object-top opacity-75 grayscale" />
                <span className="flex-1">Sacar del equipo (entra un becario, {BECARIO.rating})</span>
              </button>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

/** El duelo del día: botón para competir y las 5 rondas en directo. */
function DuelCard({ today, comp, division, admin, strength }: { today: Duel | null; comp: Competition; division: number | null; admin: boolean; strength: number }) {
  const [duel, setDuel] = useState<Duel | null>(today);
  const [shown, setShown] = useState(today ? TEAM : 0);
  const [live, setLive] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const double = comp.role === null;

  function run(d: Duel) {
    setDuel(d);
    setShown(0);
    setLive(true);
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
        if (boardRef.current) burst(boardRef.current, { count: 18, emoji: ["⭐", "✨"], spread: 110 });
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

  if (!duel)
    return (
      <div className="relative overflow-hidden rounded-[26px] ring-1 ring-white/15">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/seed/equipo/escenario.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,10,23,.3),rgba(7,10,23,.94))]" />
        <div className="relative p-5 pt-24">
          <p className="text-[12px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">
            {comp.emoji} {comp.name}
          </p>
          <h3 className="mt-1 text-[24px] font-bold leading-tight">{admin ? "Prueba una competición" : `Contra alguien de tu División ${division}`}</h3>
          <p className="mt-1 text-[14px] text-white/70">
            5 rondas, cada miembro contra uno del rival. Tu fuerza: <b className="text-white">{strength}</b>.
          </p>
          <p className="mt-1 text-[14px] text-white/70">
            Victoria +{DUEL_COINS.win * (double ? 2 : 1)} · empate +{DUEL_COINS.draw * (double ? 2 : 1)} · derrota +{DUEL_COINS.loss * (double ? 2 : 1)} monedas
            {double && " (¡premio doble!)"}
            {admin && " (sin monedas: eres administrador)"}
          </p>
          <button
            onClick={play}
            disabled={pending}
            className="game-cta mt-4 w-full rounded-full px-6 py-3.5 text-[17px] font-bold shadow-[0_12px_40px_rgba(255,255,255,.25)] transition hover:scale-[1.02] disabled:opacity-60"
          >
            {pending ? "Saliendo al escenario…" : "🏆 Competir hoy"}
          </button>
          {error && <p className="mt-2 text-[13px] text-[#ff6b6b]">{error}</p>}
        </div>
      </div>
    );

  const rounds = duel.rounds.slice(0, shown);
  const gf = rounds.filter((r) => roundWinner(r) === "me").length;
  const ga = rounds.filter((r) => roundWinner(r) === "rival").length;
  const done = shown >= duel.rounds.length && !live;
  const r = RESULT[resultOf(duel)];

  return (
    <div ref={boardRef} className="relative overflow-hidden rounded-[26px] bg-[#0b1030] ring-1 ring-white/15">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/seed/equipo/escenario.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
      <div className="relative p-5">
        <p className="text-center text-[12px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">
          {duel.comp} · {done ? "Resultado" : `Ronda ${Math.min(shown + 1, TEAM)} de ${TEAM}`}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <Team name="Tu Equipo" crest={null} power={duel.me} />
          <p className="text-[44px] font-black leading-none tabular-nums">
            {gf}
            <span className="mx-1.5 text-white/40">-</span>
            {ga}
          </p>
          <Team name={duel.rival.name} crest={duel.rival.crest} power={duel.them} />
        </div>
        <ol className="mt-4 space-y-2">
          {rounds.map((x) => {
            const w = roundWinner(x);
            return (
              <li key={x.n} className="cr-rise rounded-2xl bg-black/30 p-2.5 ring-1 ring-white/10">
                <div className="flex items-center gap-2 text-[13px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.me.image ?? BECARIO.image} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover object-top" />
                  <span className="min-w-0 flex-1 leading-tight">
                    <b className={w === "me" ? "text-[#34c759]" : ""}>{x.me.name}</b> <span className="text-white/65">{x.me.text}</span>
                  </span>
                  <b className={`w-9 text-right text-[17px] tabular-nums ${w === "me" ? "text-[#34c759]" : "text-white/60"}`}>{x.me.pts}</b>
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[13px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.rival.image ?? BECARIO.image} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover object-top" />
                  <span className="min-w-0 flex-1 leading-tight">
                    <b className={w === "rival" ? "text-[#ff6b6b]" : ""}>{x.rival.name}</b> <span className="text-white/65">{x.rival.text}</span>
                  </span>
                  <b className={`w-9 text-right text-[17px] tabular-nums ${w === "rival" ? "text-[#ff6b6b]" : "text-white/60"}`}>{x.rival.pts}</b>
                </div>
              </li>
            );
          })}
          {rounds.length === 0 && <li className="text-center text-[14px] text-white/45">Suben al escenario…</li>}
        </ol>
        {done && (
          <div className="cr-rise mt-4 rounded-2xl p-3 text-center" style={{ background: `${r.color}22`, boxShadow: `inset 0 0 0 1px ${r.color}66` }}>
            <p className="text-[22px] font-black" style={{ color: r.color }}>
              {r.label}
            </p>
            <p className="text-[14px] text-white/75">{duel.coins ? `+${duel.coins} monedas · ` : ""}Mañana, otra competición.</p>
            <button onClick={() => run(duel)} className="mt-2 text-[13px] font-semibold text-white/60 hover:text-white">
              ↺ Ver otra vez
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Team({ name, crest, power }: { name: string; crest: string | null; power: number }) {
  return (
    <div className="flex w-[34%] flex-col items-center text-center">
      {crest ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={crest} alt="" className="h-14 w-14 rounded-2xl object-cover shadow-[0_8px_20px_rgba(0,0,0,.5)]" />
      ) : (
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[linear-gradient(135deg,#0a84ff,#5b2be0)] text-[26px] shadow-[0_8px_20px_rgba(0,0,0,.5)]">🏆</span>
      )}
      <b className="mt-1.5 line-clamp-2 text-[13px] leading-tight">{name}</b>
      <span className="text-[11px] text-white/55">Fuerza {power}</span>
    </div>
  );
}
