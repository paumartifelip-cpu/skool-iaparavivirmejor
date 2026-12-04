"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import Coin from "@/components/coins/Coin";
import Walkout from "@/components/club/Walkout";
import { conquer, donate } from "@/lib/client-actions";
import { haptic, sounds } from "@/lib/fx";
import WORLD_DATA from "@/lib/world-data.json";
import { CONTINENTS, MIN_DONATION, TIER_NAMES, type ContinentId, type Country } from "@/lib/world-rules";
import type { MapCountry, MapGang } from "@/lib/world";

const WORLD = WORLD_DATA as Country[];
const FULL = { x: 0, y: 0, w: 1000, h: 450 };

/** Bandera a partir del código del país (🇪🇸). */
export const flag = (id: string) => (id.length === 2 ? String.fromCodePoint(...[...id].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "🏳️");

type Empire = { treasury: number; count: number; max: number; defense: number; members: number };

export default function WorldMap({
  countries,
  gangs,
  myGang,
  empire,
  balance,
}: {
  countries: MapCountry[];
  gangs: MapGang[];
  myGang: string | null;
  empire: Empire | null;
  balance: number;
}) {
  const router = useRouter();
  const state = useMemo(() => new Map(countries.map((c) => [c.id, c])), [countries]);
  const gangById = useMemo(() => new Map(gangs.map((g) => [g.id, g])), [gangs]);
  const [view, setView] = useState(FULL);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [amount, setAmount] = useState(50);
  const [won, setWon] = useState<{ id: string; name: string; capital: boolean } | null>(null);
  const [pending, start] = useTransition();
  const svg = useRef<SVGSVGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // Posición del ratón dentro del mapa (para la etiqueta flotante)
  const at = (e: React.PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const drag = useRef<{ x: number; y: number; v: typeof FULL; moved: boolean } | null>(null);

  const zoom = view.w / FULL.w;
  const selC = sel ? WORLD.find((c) => c.id === sel) : null;
  const selS = sel ? state.get(sel) : null;

  // ---------- Zoom y arrastrar ----------
  function toMap(clientX: number, clientY: number) {
    const b = svg.current!.getBoundingClientRect();
    return { x: view.x + ((clientX - b.left) / b.width) * view.w, y: view.y + ((clientY - b.top) / b.height) * view.h };
  }
  function clamp(v: typeof FULL) {
    const w = Math.min(FULL.w, Math.max(60, v.w));
    const h = (w / FULL.w) * FULL.h;
    return { w, h, x: Math.min(FULL.w - w, Math.max(0, v.x)), y: Math.min(FULL.h - h, Math.max(0, v.y)) };
  }
  function zoomAt(f: number, cx = view.x + view.w / 2, cy = view.y + view.h / 2) {
    const w = view.w * f;
    const h = view.h * f;
    setView(clamp({ w, h, x: cx - (cx - view.x) * f, y: cy - (cy - view.y) * f }));
  }
  function onWheel(e: React.WheelEvent) {
    const p = toMap(e.clientX, e.clientY);
    zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, p.x, p.y);
  }
  function onDown(e: React.PointerEvent) {
    drag.current = { x: e.clientX, y: e.clientY, v: view, moved: false };
  }
  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (d && e.buttons) {
      const b = svg.current!.getBoundingClientRect();
      const dx = ((e.clientX - d.x) / b.width) * view.w;
      const dy = ((e.clientY - d.y) / b.height) * view.h;
      if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 4) d.moved = true;
      if (d.moved) setView(clamp({ ...d.v, x: d.v.x - dx, y: d.v.y - dy }));
    }
  }
  function onUp() {
    setTimeout(() => (drag.current = null), 0);
  }
  function goContinent(c: ContinentId) {
    const pts = WORLD.filter((x) => x.c === c);
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const pad = 30;
    const x0 = Math.min(...xs) - pad;
    const x1 = Math.max(...xs) + pad;
    const y0 = Math.min(...ys) - pad;
    const y1 = Math.max(...ys) + pad;
    const w = Math.max(x1 - x0, ((y1 - y0) * FULL.w) / FULL.h);
    sounds.pop();
    setView(clamp({ w, h: (w / FULL.w) * FULL.h, x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - ((w / FULL.w) * FULL.h) / 2 }));
  }

  function pick(id: string) {
    if (drag.current?.moved) return;
    setSel(id);
    sounds.pop();
    haptic(8);
  }

  // ---------- Acciones ----------
  function doConquer() {
    if (!selC) return;
    start(async () => {
      try {
        const r = await conquer(selC.id);
        setWon({ id: selC.id, name: r.country, capital: r.capital });
        router.refresh();
      } catch (e) {
        sounds.wrong();
        alert((e as Error).message);
      }
    });
  }
  function doDonate() {
    start(async () => {
      try {
        await donate(amount);
        sounds.coins();
        router.refresh();
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  const fill = (id: string) => {
    const s = state.get(id);
    if (!s?.owner) return "rgba(255,255,255,.13)";
    return gangById.get(s.owner)?.color ?? "#888";
  };
  const hoverC = hover ? WORLD.find((c) => c.id === hover.id) : null;
  const hoverS = hover ? state.get(hover.id) : null;

  return (
    <div className="space-y-5">
      {/* Tu imperio */}
      {empire ? (
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_1.6fr]">
          <Stat label="Tesoro de la pandilla" value={<>{empire.treasury} <Coin size={20} /></>} />
          <Stat label="Países" value={`${empire.count} / ${empire.max}`} />
          <Stat label="Defensa" value={`+${empire.defense} %`} hint="Sube con las lecciones de la pandilla (7 días)" />
          <div className="flex flex-col justify-center gap-2 rounded-[22px] bg-white/[.06] p-4 ring-1 ring-white/10">
            <span className="text-[13px] text-white/60">Aporta monedas al tesoro (tienes {balance})</span>
            <div className="flex gap-2">
              <input
                type="number"
                min={MIN_DONATION}
                step={10}
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                className="w-24 rounded-full bg-white/10 px-4 py-2 text-[15px] outline-none ring-1 ring-white/15 focus:ring-white/40"
              />
              <button onClick={doDonate} disabled={pending || amount < MIN_DONATION || amount > balance} className="game-cta flex-1 rounded-full px-4 py-2 text-[15px] font-semibold disabled:opacity-40">
                Aportar
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] bg-[linear-gradient(135deg,rgba(52,199,89,.25),rgba(10,132,255,.2))] p-5 ring-1 ring-white/15">
          <p className="text-[16px]">
            <b>Los países se conquistan en equipo.</b> Únete a una pandilla o crea la tuya para empezar vuestro imperio.
          </p>
          <Link href="/juego/pandillas" className="game-cta rounded-full px-5 py-2.5 text-[15px] font-semibold">
            Ir a pandillas ›
          </Link>
        </div>
      )}

      {/* Continentes */}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => (sounds.pop(), setView(FULL))} className="rounded-full bg-white/10 px-4 py-1.5 text-[14px] font-medium hover:bg-white/20">
          🌍 Todo el mundo
        </button>
        {(Object.keys(CONTINENTS) as ContinentId[]).map((c) => (
          <button key={c} onClick={() => goContinent(c)} className="rounded-full bg-white/10 px-4 py-1.5 text-[14px] font-medium hover:bg-white/20">
            {CONTINENTS[c].emoji} {CONTINENTS[c].name}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        {/* El mapa */}
        <div ref={box} className="relative overflow-hidden rounded-[28px] bg-[radial-gradient(circle_at_50%_40%,#0f2a5c,#060a1a_75%)] ring-1 ring-white/10">
          <svg
            ref={svg}
            viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
            className="block h-auto w-full cursor-grab touch-none select-none active:cursor-grabbing"
            onWheel={onWheel}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerLeave={() => {
              setHover(null);
              onUp();
            }}
            role="img"
            aria-label="Mapa del mundo"
          >
            {/* Cuadrícula de meridianos, como un globo */}
            <g stroke="rgba(255,255,255,.05)" strokeWidth={0.6 * zoom}>
              {Array.from({ length: 19 }, (_, i) => (
                <line key={`v${i}`} x1={i * 55.5} y1={0} x2={i * 55.5} y2={450} />
              ))}
              {Array.from({ length: 9 }, (_, i) => (
                <line key={`h${i}`} x1={0} y1={i * 56} x2={1000} y2={i * 56} />
              ))}
            </g>
            {WORLD.filter((c) => c.d).map((c) => {
              const s = state.get(c.id);
              const mine = !!myGang && s?.owner === myGang;
              const on = sel === c.id || hover?.id === c.id;
              return (
                <path
                  key={c.id}
                  data-country={c.id}
                  d={c.d}
                  fill={fill(c.id)}
                  fillOpacity={s?.owner ? (on ? 1 : 0.82) : on ? 0.3 : 1}
                  stroke={sel === c.id ? "#fff" : mine ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.22)"}
                  strokeWidth={(sel === c.id ? 1.6 : mine ? 0.9 : 0.4) * zoom}
                  className="cursor-pointer transition-[fill-opacity] duration-150"
                  onPointerEnter={(e) => setHover({ id: c.id, ...at(e) })}
                  onPointerMove={(e) => setHover({ id: c.id, ...at(e) })}
                  onPointerLeave={() => setHover(null)}
                  onClick={() => pick(c.id)}
                />
              );
            })}
            {/* Países pequeños: un punto */}
            {WORLD.filter((c) => !c.d).map((c) => (
              <circle
                key={c.id}
                data-country={c.id}
                cx={c.x}
                cy={c.y}
                r={(sel === c.id ? 3.6 : 2.4) * Math.max(zoom, 0.35)}
                fill={state.get(c.id)?.owner ? fill(c.id) : "rgba(255,255,255,.45)"}
                stroke={sel === c.id ? "#fff" : "rgba(0,0,0,.4)"}
                strokeWidth={0.5 * zoom}
                className="cursor-pointer"
                onPointerEnter={(e) => setHover({ id: c.id, ...at(e) })}
                onPointerLeave={() => setHover(null)}
                onClick={() => pick(c.id)}
              />
            ))}
            {/* Capitales */}
            {WORLD.filter((c) => state.get(c.id)?.capital).map((c) => (
              <text key={`k${c.id}`} x={c.x} y={c.y} fontSize={14 * Math.max(zoom, 0.4)} textAnchor="middle" dominantBaseline="middle" className="pointer-events-none">
                👑
              </text>
            ))}
          </svg>

          {/* Botones de zoom */}
          <div className="absolute bottom-4 right-4 flex flex-col overflow-hidden rounded-2xl bg-black/50 ring-1 ring-white/15 backdrop-blur">
            <button onClick={() => zoomAt(1 / 1.5)} className="grid h-10 w-10 place-items-center text-[20px] hover:bg-white/10" aria-label="Acercar">
              +
            </button>
            <button onClick={() => zoomAt(1.5)} className="grid h-10 w-10 place-items-center text-[20px] hover:bg-white/10" aria-label="Alejar">
              −
            </button>
          </div>
          <p className="pointer-events-none absolute bottom-4 left-5 text-[12px] text-white/40">Arrastra para moverte · rueda o +/− para acercarte</p>

          {hover && hoverC && (
            <div className="pointer-events-none absolute z-50 -translate-x-1/2 -translate-y-[130%] whitespace-nowrap rounded-xl bg-black/85 px-3 py-2 text-[13px] shadow-xl ring-1 ring-white/15" style={{ left: hover.x, top: hover.y }}>
              <b>
                {flag(hoverC.id)} {hoverC.name}
              </b>
              <span className="ml-2 text-white/60">
                {hoverS?.owner ? `${gangById.get(hoverS.owner)?.emoji} ${gangById.get(hoverS.owner)?.name}` : "Libre"}
              </span>
            </div>
          )}
        </div>

        {/* Ficha del país */}
        <aside className="rounded-[28px] bg-white/[.06] p-6 ring-1 ring-white/10">
          {!selC || !selS ? (
            <div className="flex h-full flex-col justify-center text-center text-white/60">
              <p className="text-[54px]">🗺️</p>
              <p className="mt-2 text-[17px] font-semibold text-white">Elige un país</p>
              <p className="mt-1 text-[14px]">Pulsa cualquier país del mapa para ver de quién es, cuánto da y cuánto cuesta conquistarlo.</p>
            </div>
          ) : (
            <div key={selC.id} className="cr-rise space-y-4">
              <div>
                <p className="text-[56px] leading-none">{flag(selC.id)}</p>
                <h3 className="mt-2 text-[26px] font-bold leading-tight tracking-[-0.02em]">{selC.name}</h3>
                <p className="text-[14px] text-white/60">
                  {CONTINENTS[selC.c].emoji} {CONTINENTS[selC.c].name} · {TIER_NAMES[selC.t]}
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-[14px]">
                <Info k="Dueño" v={selS.owner ? `${gangById.get(selS.owner)?.emoji ?? ""} ${gangById.get(selS.owner)?.name ?? "—"}` : "Libre"} />
                <Info k="Tributo" v={`${selS.tribute} al día`} />
                {selS.owner && <Info k="Defensa" v={`+${selS.defense} %`} />}
                {selS.capital && <Info k="Capital" v={selS.protected ? "👑 Protegida" : "👑 Sin proteger"} />}
              </dl>
              {selS.revenge && <p className="rounded-xl bg-[#ff9f0a]/20 px-3 py-2 text-[13px] text-[#ffd08a]">¡Os lo quitaron hace poco! Recuperarlo os cuesta un 30 % menos.</p>}
              {selS.owner === myGang && myGang ? (
                <p className="rounded-xl bg-[#34c759]/20 px-3 py-2.5 text-[14px] text-[#8ff0b0]">✓ Es vuestro. Os da {selS.tribute} monedas al día para el tesoro.</p>
              ) : selS.protected ? (
                <p className="rounded-xl bg-white/10 px-3 py-2.5 text-[14px] text-white/75">Es una capital: no se puede conquistar mientras su pandilla siga aprendiendo cada semana.</p>
              ) : myGang && empire ? (
                <button
                  onClick={doConquer}
                  disabled={pending || empire.treasury < selS.price || empire.count >= empire.max}
                  className="game-cta w-full rounded-full px-5 py-3 text-[16px] font-semibold transition hover:scale-[1.02] disabled:opacity-40 disabled:hover:scale-100"
                >
                  {pending ? "Conquistando…" : empire.count >= empire.max ? "Ya tenéis el máximo de países" : empire.treasury < selS.price ? `Al tesoro le faltan ${selS.price - empire.treasury}` : `⚔️ Conquistar · ${selS.price}`}
                  {!pending && empire.treasury >= selS.price && empire.count < empire.max && <Coin size={16} className="ml-1" />}
                </button>
              ) : (
                <Link href="/juego/pandillas" className="game-cta block rounded-full px-5 py-3 text-center text-[15px] font-semibold">
                  Únete a una pandilla para conquistar
                </Link>
              )}
              {selS.owner && selS.owner !== myGang && !selS.protected && (
                <p className="text-[12px] text-white/45">Cuanto más aprende su pandilla, más cara sale. Si dejan de aprender, se abarata.</p>
              )}
            </div>
          )}
        </aside>
      </div>

      {won && (
        <Walkout
          color="#34c759"
          clues={[
            { small: "Nueva conquista", big: CONTINENTS[WORLD.find((c) => c.id === won.id)!.c].name },
            { small: won.capital ? "Vuestra capital" : "Ya es vuestro", big: won.name },
          ]}
          onDone={() => setWon(null)}
          doneLabel="¡A por más!"
        >
          <div className="text-center">
            <p className="text-[140px] leading-none">{flag(won.id)}</p>
            <p className="mt-4 text-[40px] font-black">{won.name}</p>
            {won.capital && <p className="mt-1 text-[18px] text-white/70">👑 Vuestra capital: protegida mientras sigáis aprendiendo.</p>}
          </div>
        </Walkout>
      )}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-[22px] bg-white/[.06] p-4 ring-1 ring-white/10" title={hint}>
      <p className="text-[13px] text-white/60">{label}</p>
      <p className="mt-1 text-[26px] font-bold tracking-[-0.02em]">{value}</p>
    </div>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl bg-white/[.05] px-3 py-2">
      <dt className="text-[12px] text-white/50">{k}</dt>
      <dd className="truncate font-semibold">{v}</dd>
    </div>
  );
}
