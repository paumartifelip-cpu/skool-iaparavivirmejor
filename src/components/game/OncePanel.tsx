"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { playMatch, saveOnce } from "@/lib/client-actions";
import { burst, fireworks, sounds } from "@/lib/fx";
import {
  autoLineup,
  CANTERANO,
  FORMATION_IDS,
  LINE_NAMES,
  MATCH_COINS,
  placeTeam,
  resultOf,
  teamStats,
  type Form,
  type Formation,
  type Match,
  type Placed,
  type Player,
} from "@/lib/once-rules";

const RARITY_BG: Record<string, string> = {
  oro: "linear-gradient(160deg,#fff1b8,#e0b43c 45%,#8a6510)",
  plata: "linear-gradient(160deg,#ffffff,#c4ccd8 45%,#6b7584)",
  comun: "linear-gradient(160deg,#f6d2b0,#b9773f 45%,#5e3417)",
};

const RESULT = {
  win: { label: "¡Victoria!", color: "#34c759" },
  draw: { label: "Empate", color: "#ffd60a" },
  loss: { label: "Derrota", color: "#ff453a" },
};

export default function OncePanel({
  players,
  formation: f0,
  slots: s0,
  form,
  today,
  recent,
  division,
  admin,
}: {
  players: Player[];
  formation: Formation;
  slots: (string | null)[];
  form: Form;
  today: Match | null;
  recent: Match[];
  division: number | null;
  admin: boolean;
}) {
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const [formation, setFormation] = useState<Formation>(f0);
  const [ids, setIds] = useState<(string | null)[]>(s0);
  const [pick, setPick] = useState<number | null>(null);
  const [saving, startSave] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slots = ids.map((id) => (id ? byId.get(id) ?? null : null));
  const placed = placeTeam(formation, slots);
  const stats = teamStats(placed, form);

  function commit(f: Formation, next: (string | null)[]) {
    setFormation(f);
    setIds(next);
    setSaved(false);
    setError(null);
    startSave(async () => {
      try {
        await saveOnce(f, next);
        setSaved(true);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  function put(slot: number, id: string | null) {
    const next = [...ids];
    const from = id ? next.indexOf(id) : -1;
    // Si ya jugaba en otro hueco, se cambian el sitio
    if (from >= 0) next[from] = next[slot];
    next[slot] = id;
    sounds.pop();
    setPick(null);
    commit(formation, next);
  }

  const auto = () => {
    sounds.shimmer();
    commit(formation, autoLineup(formation, players).map((p) => p?.id ?? null));
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section className="space-y-4">
        {/* Los números del equipo */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat big label="Media" value={stats.media} hint={`${players.length} cromo${players.length === 1 ? "" : "s"} fichado${players.length === 1 ? "" : "s"}`} />
          <Stat label="Química" value={`${stats.chem}/33`} hint={`+${stats.chemBonus} de fuerza`} />
          <Stat label="Forma" value={`${form.emoji} ${form.label}`} hint={`${form.lessons} lecciones esta semana · +${form.bonus}`} small />
          <Stat label="Fuerza" value={stats.strength} hint="media + química + forma" accent />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-full bg-white/[.07] p-1 ring-1 ring-white/10">
            {FORMATION_IDS.map((f) => (
              <button
                key={f}
                onClick={() => f !== formation && commit(f, ids)}
                className={`rounded-full px-3.5 py-1.5 text-[14px] font-semibold tabular-nums transition ${f === formation ? "bg-white text-[#070a17]" : "text-white/70 hover:text-white"}`}
              >
                {f}
              </button>
            ))}
          </div>
          <button onClick={auto} className="rounded-full bg-white/10 px-4 py-2 text-[14px] font-semibold ring-1 ring-white/15 hover:bg-white/15">
            ✨ Alineación automática
          </button>
          <span className="text-[13px] text-white/50">{saving ? "Guardando…" : saved ? "Guardado ✓" : ""}</span>
          {error && <span className="text-[13px] text-[#ff6b6b]">{error}</span>}
        </div>

        <Pitch placed={placed} onPick={setPick} />

        <p className="text-[13px] text-white/55">
          Toca un hueco para cambiar al jugador. Cada familia de cursos juega en una línea (fuera de ella rinde −8). Los cromos de la misma familia juntos suben la química.
        </p>
      </section>

      <aside className="order-first space-y-4 lg:order-none">
        <MatchCard today={today} division={division} admin={admin} strength={stats.strength} />
        {form.next !== null && (
          <div className="rounded-[22px] bg-[linear-gradient(135deg,rgba(10,132,255,.25),rgba(139,92,246,.2))] p-4 ring-1 ring-white/10">
            <p className="text-[15px] font-bold">💪 Entrena a tu equipo</p>
            <p className="mt-1 text-[14px] text-white/75">
              Completa {form.next - form.lessons} lección{form.next - form.lessons === 1 ? "" : "es"} más esta semana y tu equipo juega con +{formOfNext(form)} de fuerza.
            </p>
          </div>
        )}
        <div className="rounded-[22px] bg-white/[.06] p-4 ring-1 ring-white/10">
          <p className="text-[15px] font-bold">📈 Cómo mejorar tu once</p>
          <ul className="mt-2 space-y-1.5 text-[14px] text-white/75">
            <li>🎴 Termina un curso: fichas a su cromo.</li>
            <li>⬆️ Sube tus cromos de nivel con copias de los sobres: +3 por nivel.</li>
            <li>🌈 Aprueba todos los tests de un curso: su cromo es holográfico, +4.</li>
            <li>🧪 Junta cromos de la misma familia: más química.</li>
          </ul>
        </div>
        {recent.length > 0 && (
          <div className="rounded-[22px] bg-white/[.06] p-4 ring-1 ring-white/10">
            <p className="mb-2 text-[15px] font-bold">Últimos partidos</p>
            <ul className="space-y-1.5">
              {recent.map((m) => {
                const r = RESULT[resultOf(m)];
                return (
                  <li key={m.day} className="flex items-center gap-3 text-[14px]">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-[12px] font-black text-[#070a17]" style={{ background: r.color }}>
                      {resultOf(m) === "win" ? "V" : resultOf(m) === "draw" ? "E" : "D"}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-white/80">{m.rival.name}</span>
                    <b className="tabular-nums">
                      {m.gf}-{m.ga}
                    </b>
                    <span className="w-14 text-right text-[12px] text-white/45">{m.day.slice(8, 10)}/{m.day.slice(5, 7)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </aside>

      {pick !== null && <Picker slot={pick} placed={placed} players={players} ids={ids} onPut={put} onClose={() => setPick(null)} />}
    </div>
  );
}

const formOfNext = (f: Form) => (f.next === 1 ? 2 : f.next === 3 ? 4 : 6) - f.bonus;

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

/** El campo, visto desde arriba, con los 11 en su sitio. */
function Pitch({ placed, onPick }: { placed: Placed[]; onPick: (i: number) => void }) {
  return (
    <div className="relative mx-auto aspect-[3/4] w-full max-w-[640px] overflow-hidden rounded-[28px] shadow-[0_30px_80px_-30px_rgba(0,0,0,.8)] ring-1 ring-white/15">
      <div className="absolute inset-0 bg-[url('/seed/once/cesped.jpg')] bg-cover bg-center" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,transparent_40%,rgba(0,0,0,.45))]" />
      {/* Líneas del campo */}
      <div className="pointer-events-none absolute inset-[4%] rounded-sm border-2 border-white/60">
        <div className="absolute inset-x-0 top-1/2 border-t-2 border-white/60" />
        <div className="absolute left-1/2 top-1/2 aspect-square w-[26%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/60" />
        <div className="absolute left-[22%] right-[22%] top-0 h-[15%] border-2 border-t-0 border-white/60" />
        <div className="absolute left-[36%] right-[36%] top-0 h-[6%] border-2 border-t-0 border-white/60" />
        <div className="absolute bottom-0 left-[22%] right-[22%] h-[15%] border-2 border-b-0 border-white/60" />
        <div className="absolute bottom-0 left-[36%] right-[36%] h-[6%] border-2 border-b-0 border-white/60" />
      </div>
      {placed.map((p, i) => (
        <button
          key={i}
          onClick={() => onPick(i)}
          className="group absolute w-[17%] max-w-[92px] -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-500"
          style={{ left: `${p.slot.x}%`, top: `${p.slot.y}%` }}
          aria-label={`${LINE_NAMES[p.slot.line]}: ${p.player?.name ?? CANTERANO.name}`}
        >
          <MiniCard p={p} />
        </button>
      ))}
    </div>
  );
}

function MiniCard({ p }: { p: Placed }) {
  const pl = p.player;
  const bg = pl ? RARITY_BG[pl.rarity] ?? RARITY_BG.comun : "linear-gradient(160deg,#5d6270,#2a2e38)";
  return (
    <span
      className={`relative block overflow-hidden rounded-[12px] p-[3px] shadow-[0_10px_24px_rgba(0,0,0,.5)] transition group-hover:-translate-y-1 group-hover:scale-105 ${pl?.holo ? "ring-2 ring-[#bf5af2]" : ""}`}
      style={{ background: bg }}
    >
      <span className="relative block aspect-[4/5] overflow-hidden rounded-[9px] bg-[#0b1640]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={pl?.image ?? CANTERANO.image} alt="" className={`h-full w-full object-cover object-top ${pl ? "" : "opacity-70 grayscale"}`} />
        <span className="absolute left-1 top-1 rounded-md bg-black/70 px-1 text-[13px] font-black leading-tight text-white tabular-nums">{p.rating}</span>
        {!p.inLine && <span className="absolute right-1 top-1 rounded-md bg-[#ff453a] px-1 text-[10px] font-bold leading-tight text-white">−8</span>}
      </span>
      <span className="block truncate px-0.5 pt-0.5 text-center text-[10px] font-bold leading-tight text-[#1a1206] sm:text-[11px]">{pl?.name ?? "Canterano"}</span>
      <span className="flex justify-center gap-0.5 pb-0.5">
        {[0, 1, 2].map((k) => (
          <span key={k} className={`h-1.5 w-1.5 rounded-full ${k < p.chem ? "bg-[#1f9d55]" : "bg-black/25"}`} />
        ))}
      </span>
    </span>
  );
}

/** Elegir quién juega en un hueco. */
function Picker({
  slot,
  placed,
  players,
  ids,
  onPut,
  onClose,
}: {
  slot: number;
  placed: Placed[];
  players: Player[];
  ids: (string | null)[];
  onPut: (slot: number, id: string | null) => void;
  onClose: () => void;
}) {
  const line = placed[slot].slot.line;
  const cur = ids[slot];
  const list = [...players].sort((a, b) => Number(b.line === line) - Number(a.line === line) || b.rating - a.rating);
  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div
        className="max-h-[80vh] w-full max-w-[520px] overflow-hidden rounded-t-[28px] bg-[#0d1330] text-white ring-1 ring-white/15 sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/10 p-5">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">Hueco de {LINE_NAMES[line].toLowerCase()}</p>
            <h3 className="text-[20px] font-bold">¿Quién juega aquí?</h3>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[18px] hover:bg-white/20" aria-label="Cerrar">
            ×
          </button>
        </div>
        <ul className="max-h-[60vh] space-y-1.5 overflow-y-auto p-3">
          {list.length === 0 && (
            <li className="p-4 text-[15px] text-white/70">Aún no tienes cromos. Termina tu primer curso y ficharás a tu primer jugador.</li>
          )}
          {list.map((p) => {
            const at = ids.indexOf(p.id);
            const inLine = p.line === line;
            return (
              <li key={p.id}>
                <button
                  disabled={p.id === cur}
                  onClick={() => onPut(slot, p.id)}
                  className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-white/10 disabled:opacity-50"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image ?? CANTERANO.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover object-top" style={{ background: RARITY_BG[p.rarity] }} />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[15px]">{p.name}</b>
                    <span className="text-[12.5px] text-white/55">
                      {LINE_NAMES[p.line]} · nivel {p.level}
                      {p.holo ? " · 🌈" : ""}
                      {at >= 0 ? (p.id === cur ? " · juega aquí" : " · en el once (se cambian)") : ""}
                    </span>
                  </span>
                  <span className="text-right">
                    <b className="block text-[20px] font-black tabular-nums">{inLine ? p.rating : p.rating - 8}</b>
                    {!inLine && <span className="text-[11px] text-[#ff6b6b]">fuera de línea</span>}
                  </span>
                </button>
              </li>
            );
          })}
          {cur && (
            <li>
              <button onClick={() => onPut(slot, null)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left text-white/70 hover:bg-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={CANTERANO.image} alt="" className="h-12 w-12 rounded-xl object-cover object-top opacity-70 grayscale" />
                <span className="flex-1">Sacar del once (juega un canterano, {CANTERANO.rating})</span>
              </button>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

/** El partido del día: botón para jugar y el marcador en directo. */
function MatchCard({ today, division, admin, strength }: { today: Match | null; division: number | null; admin: boolean; strength: number }) {
  const [match, setMatch] = useState<Match | null>(today);
  const [clock, setClock] = useState(today ? 90 : 0);
  const [live, setLive] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const seen = useRef(0);
  const router = useRouter();

  function run(m: Match) {
    setMatch(m);
    setClock(0);
    seen.current = 0;
    setLive(true);
    sounds.riser(1.2);
  }

  // El reloj corre del 0' al 90' en unos 7 segundos; con cada gol, ruido; al 90', el pitido final
  useEffect(() => {
    if (!live || !match) return;
    let min = 0;
    const t = setInterval(() => {
      min = Math.min(90, min + 1);
      setClock(min);
      const goals = match.events.filter((e) => e.min <= min).length;
      if (goals > seen.current) {
        seen.current = goals;
        if (match.events[goals - 1].side === "me") {
          sounds.impact();
          if (boardRef.current) burst(boardRef.current, { count: 26, emoji: ["⚽", "🎉"], spread: 120 });
        } else sounds.wrong();
      }
      if (min >= 90) {
        clearInterval(t);
        setLive(false);
        const r = resultOf(match);
        if (r === "win") {
          sounds.fanfare();
          fireworks(4);
        } else if (r === "draw") sounds.done();
        if (match.coins) setTimeout(() => sounds.coins(), 500);
        // Ahora sí: el marcador de la semana y las monedas (antes, destriparían el resultado)
        router.refresh();
      }
    }, 80);
    return () => clearInterval(t);
  }, [live, match, router]);

  function play() {
    setError(null);
    start(async () => {
      try {
        const r = await playMatch();
        run(r.match);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  if (!match)
    return (
      <div className="relative overflow-hidden rounded-[26px] ring-1 ring-white/15">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/seed/once/estadio.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,10,23,.35),rgba(7,10,23,.92))]" />
        <div className="relative p-5 pt-24">
          <p className="text-[12px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">Partido de hoy</p>
          <h3 className="mt-1 text-[24px] font-bold leading-tight">{admin ? "Prueba un partido" : `Contra alguien de tu División ${division}`}</h3>
          <p className="mt-1 text-[14px] text-white/70">
            Tu fuerza: <b className="text-white">{strength}</b>. Victoria +{MATCH_COINS.win} · empate +{MATCH_COINS.draw} · derrota +{MATCH_COINS.loss} monedas
            {admin && " (sin monedas: eres administrador)"}
          </p>
          <button
            onClick={play}
            disabled={pending}
            className="game-cta mt-4 w-full rounded-full px-6 py-3.5 text-[17px] font-bold text-[#070a17] shadow-[0_12px_40px_rgba(255,255,255,.25)] transition hover:scale-[1.02] disabled:opacity-60"
          >
            {pending ? "Saltando al campo…" : "⚽ Jugar el partido de hoy"}
          </button>
          {error && <p className="mt-2 text-[13px] text-[#ff6b6b]">{error}</p>}
        </div>
      </div>
    );

  const shown = match.events.filter((e) => e.min <= clock);
  const gf = shown.filter((e) => e.side === "me").length;
  const ga = shown.length - gf;
  const done = clock >= 90 && !live;
  const r = RESULT[resultOf(match)];

  return (
    <div ref={boardRef} className="relative overflow-hidden rounded-[26px] bg-[#0b1030] ring-1 ring-white/15">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/seed/once/estadio.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
      <div className="relative p-5">
        <p className="text-center text-[12px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">{done ? "Final del partido" : "En directo"}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <Team name="Mi Once" crest={null} power={match.me} />
          <div className="text-center">
            <p className="text-[44px] font-black leading-none tabular-nums">
              {gf}
              <span className="mx-1.5 text-white/40">-</span>
              {ga}
            </p>
            <p className={`mt-1 text-[14px] font-bold tabular-nums ${done ? "" : "animate-pulse text-[#34c759]"}`}>{done ? "90'" : `${clock}'`}</p>
          </div>
          <Team name={match.rival.name} crest={match.rival.crest} power={match.them} />
        </div>
        <ul className="mt-4 min-h-[48px] space-y-1 text-[14px]">
          {shown.map((e) => (
            <li key={`${e.min}${e.side}`} className={`cr-rise flex gap-2 ${e.side === "me" ? "" : "flex-row-reverse text-right text-white/70"}`}>
              <span className="font-bold tabular-nums text-white/60">{e.min}&apos;</span>
              <span>⚽ {e.who}</span>
            </li>
          ))}
          {shown.length === 0 && <li className="text-center text-white/45">{done ? "Partido sin goles." : "Ruedan el balón…"}</li>}
        </ul>
        {done && (
          <div className="cr-rise mt-4 rounded-2xl p-3 text-center" style={{ background: `${r.color}22`, boxShadow: `inset 0 0 0 1px ${r.color}66` }}>
            <p className="text-[22px] font-black" style={{ color: r.color }}>
              {r.label}
            </p>
            <p className="text-[14px] text-white/75">
              {match.coins ? `+${match.coins} monedas · ` : ""}Mañana, otro partido.
            </p>
            <button onClick={() => run(match)} className="mt-2 text-[13px] font-semibold text-white/60 hover:text-white">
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
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[linear-gradient(135deg,#0a84ff,#5b2be0)] text-[26px] shadow-[0_8px_20px_rgba(0,0,0,.5)]">⚽</span>
      )}
      <b className="mt-1.5 line-clamp-2 text-[13px] leading-tight">{name}</b>
      <span className="text-[11px] text-white/55">Fuerza {power}</span>
    </div>
  );
}
