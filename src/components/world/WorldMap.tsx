"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import Coin from "@/components/coins/Coin";
import Walkout from "@/components/club/Walkout";
import { conquer, donate } from "@/lib/client-actions";
import { haptic, sounds } from "@/lib/fx";
import WORLD_DATA from "@/lib/world-data.json";
import { CONTINENTS, flag, MIN_DONATION, type ContinentId, type Country } from "@/lib/world-rules";
import type { MapCountry, MapGang } from "@/lib/world";

const WORLD = WORLD_DATA as Country[];
const BY_ID = new Map(WORLD.map((c) => [c.id, c]));


type Empire = { treasury: number; count: number; max: number; defense: number; members: number };
type View = { lam: number; phi: number; z: number };

// ---------- El globo: proyección ortográfica (como se ve la Tierra desde el espacio) ----------
const W = 1000;
const H = 640;
const BASE_R = 245;
const RAD = Math.PI / 180;

// Centro de cada continente, para volar hasta él
const CONT_CENTER: Record<ContinentId, [number, number]> = { EU: [15, 50], AS: [90, 35], AF: [20, 3], NA: [-100, 42], SA: [-60, -18], OC: [140, -25] };

// Estrellas fijas del fondo (siempre las mismas)
const STARS = Array.from({ length: 90 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const b = Math.sin(i * 78.233) * 12543.123;
  const c = Math.sin(i * 3.7) * 9999.1;
  return { x: (a - Math.floor(a)) * W, y: (b - Math.floor(b)) * H, r: 0.4 + (c - Math.floor(c)) * 1.2 };
});

function projector(v: View, cx: number) {
  const R = BASE_R * v.z;
  const s0 = Math.sin(v.phi * RAD);
  const c0 = Math.cos(v.phi * RAD);
  /** Devuelve [x, y, visible]. Si queda detrás, lo pega al borde del globo. */
  return (lon: number, lat: number): [number, number, boolean] => {
    const l = (lon - v.lam) * RAD;
    const p = lat * RAD;
    const cp = Math.cos(p);
    const x = cp * Math.sin(l);
    const y = c0 * Math.sin(p) - s0 * cp * Math.cos(l);
    const front = s0 * Math.sin(p) + c0 * cp * Math.cos(l) >= 0;
    if (front) return [cx + x * R, H / 2 - y * R, true];
    const k = 1 / (Math.hypot(x, y) || 1);
    return [cx + x * k * R, H / 2 - y * k * R, false];
  };
}

function ringPath(flat: number[], P: ReturnType<typeof projector>) {
  let d = "";
  let any = false;
  for (let i = 0; i < flat.length; i += 2) {
    const [x, y, f] = P(flat[i], flat[i + 1]);
    if (f) any = true;
    d += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
  }
  return any ? d + "Z" : "";
}

function graticule(P: ReturnType<typeof projector>) {
  let d = "";
  const line = (pts: [number, number][]) => {
    let pen = false;
    for (const [lo, la] of pts) {
      const [x, y, f] = P(lo, la);
      if (!f) {
        pen = false;
        continue;
      }
      d += (pen ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
      pen = true;
    }
  };
  for (let lo = -180; lo < 180; lo += 30) line(Array.from({ length: 37 }, (_, i) => [lo, -90 + i * 5]));
  for (let la = -60; la <= 60; la += 30) line(Array.from({ length: 73 }, (_, i) => [-180 + i * 5, la]));
  return d;
}

const clampView = (nv: View): View => ({
  lam: ((((nv.lam + 180) % 360) + 360) % 360) - 180,
  phi: Math.max(-80, Math.min(80, nv.phi)),
  z: Math.max(0.8, Math.min(4, nv.z)),
});
const wideQuery = "(min-width: 1024px)";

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
  const me = myGang ? gangById.get(myGang) : null;
  const wide = useSyncExternalStore(
    (cb) => {
      const m = matchMedia(wideQuery);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => matchMedia(wideQuery).matches,
    () => true,
  );
  const cx = wide ? 345 : W / 2;
  // El globo se dibuja solo en el navegador (los cálculos pueden variar un decimal respecto al servidor)
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  // Empieza mirando a vuestra capital (o a Europa)
  const home = useMemo(() => {
    const cap = countries.find((c) => c.capital && c.owner === myGang);
    return cap ? BY_ID.get(cap.id)?.ll ?? CONT_CENTER.EU : CONT_CENTER.EU;
  }, [countries, myGang]);
  const [view, setView] = useState<View>({ lam: home[0], phi: Math.max(-50, Math.min(50, home[1])), z: 1 });
  const v = useRef(view);
  const [hover, setHover] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [give, setGive] = useState(false);
  const [amount, setAmount] = useState(50);
  const [won, setWon] = useState<{ id: string; name: string; capital: boolean } | null>(null);
  const [pending, start] = useTransition();
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean; t: number } | null>(null);
  const vel = useRef({ lam: 0, phi: 0 });
  const fly = useRef<{ from: View; to: View; t0: number } | null>(null);
  const idleSince = useRef(0);
  const busy = useRef(false); // ratón encima o algo elegido: no gira solo
  useEffect(() => {
    busy.current = !!hover || !!sel;
  }, [hover, sel]);

  function set(nv: View) {
    const n = clampView(nv);
    v.current = n;
    setView(n);
  }

  // Un solo bucle de animación: volar, inercia y girar solo
  useEffect(() => {
    let raf = 0;
    const set = (nv: View) => {
      const n = clampView(nv);
      v.current = n;
      setView(n);
    };
    const tick = (now: number) => {
      const cur = v.current;
      if (fly.current) {
        if (fly.current.t0 < 0) fly.current.t0 = now;
        const { from, to, t0 } = fly.current;
        const k = Math.min(1, (now - t0) / 900);
        const e = 1 - Math.pow(1 - k, 3);
        let dl = to.lam - from.lam;
        if (dl > 180) dl -= 360;
        if (dl < -180) dl += 360;
        set({ lam: from.lam + dl * e, phi: from.phi + (to.phi - from.phi) * e, z: from.z + (to.z - from.z) * e });
        if (k >= 1) {
          fly.current = null;
          idleSince.current = now;
        }
      } else if (!drag.current && (Math.abs(vel.current.lam) > 0.02 || Math.abs(vel.current.phi) > 0.02)) {
        set({ ...cur, lam: cur.lam + vel.current.lam, phi: cur.phi + vel.current.phi });
        vel.current.lam *= 0.93;
        vel.current.phi *= 0.93;
        idleSince.current = now;
      } else if (!drag.current && !busy.current && now - idleSince.current > 2500) {
        set({ ...cur, lam: cur.lam + 0.06 });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Pellizcar en el trackpad (o Ctrl + rueda) acerca y aleja
  useEffect(() => {
    const el = svg.current!;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const n = clampView({ ...v.current, z: v.current.z * Math.exp(-e.deltaY * 0.01) });
      v.current = n;
      setView(n);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  function units() {
    const b = svg.current!.getBoundingClientRect();
    return W / b.width;
  }
  function onDown(e: React.PointerEvent) {
    fly.current = null;
    vel.current = { lam: 0, phi: 0 };
    drag.current = { x: e.clientX, y: e.clientY, moved: false, t: performance.now() };
  }
  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !e.buttons) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
    if (!d.moved) (e.target as Element).setPointerCapture?.(e.pointerId);
    d.moved = true;
    const k = (units() / (BASE_R * v.current.z)) * 57.3;
    const dl = -dx * k;
    const dp = dy * k;
    vel.current = { lam: dl, phi: dp };
    d.x = e.clientX;
    d.y = e.clientY;
    set({ ...v.current, lam: v.current.lam + dl, phi: v.current.phi + dp });
  }
  function onUp() {
    idleSince.current = performance.now();
    setTimeout(() => (drag.current = null), 0);
  }
  function flyTo(lon: number, lat: number, z = v.current.z) {
    vel.current = { lam: 0, phi: 0 };
    fly.current = { from: v.current, to: { lam: lon, phi: Math.max(-60, Math.min(60, lat)), z }, t0: -1 }; // el bucle pone la hora de salida
  }
  function zoomBy(f: number) {
    sounds.pop();
    flyTo(v.current.lam, v.current.phi, Math.max(0.8, Math.min(4, v.current.z * f)));
  }
  function pick(id: string) {
    if (drag.current?.moved) return;
    const c = BY_ID.get(id);
    if (!c) return;
    setSel(id);
    setGive(false);
    sounds.pop();
    haptic(8);
    flyTo(c.ll[0], c.ll[1], Math.max(v.current.z, c.t <= 2 ? 2.2 : c.t === 3 ? 1.6 : 1.2));
  }

  // ---------- Acciones ----------
  const selC = sel ? BY_ID.get(sel) : null;
  const selS = sel ? state.get(sel) : null;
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
        setGive(false);
        router.refresh();
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  // ---------- Dibujo ----------
  const P = projector(view, cx);
  const R = BASE_R * view.z;
  const color = (id: string) => {
    const s = state.get(id);
    return s?.owner ? (gangById.get(s.owner)?.color ?? "#888") : null;
  };
  const shapes = (mounted ? WORLD : []).filter((c) => c.g.length).map((c) => ({ c, d: c.g.map((r) => ringPath(r, P)).join("") })).filter((x) => x.d);
  const marks = (mounted ? WORLD : []).map((c) => {
    const [x, y, f] = P(c.ll[0], c.ll[1]);
    return { c, x, y, f };
  }).filter((m) => m.f);
  const hoverC = hover ? BY_ID.get(hover) : null;
  const hoverM = hover ? marks.find((m) => m.c.id === hover) : null;
  const selM = sel ? marks.find((m) => m.c.id === sel) : null;

  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-[32px] bg-[radial-gradient(ellipse_at_35%_50%,#0d1f4d_0%,#050816_65%)] ring-1 ring-white/10">
        <div className="relative">
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="block h-[62vh] max-h-[680px] min-h-[420px] w-full cursor-grab touch-none select-none active:cursor-grabbing"
          preserveAspectRatio="xMidYMid slice"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          role="img"
          aria-label="Globo terráqueo con los países"
        >
          <defs>
            <radialGradient id="ocean" cx="38%" cy="32%" r="75%">
              <stop offset="0%" stopColor="#2b6fd6" />
              <stop offset="55%" stopColor="#123a8a" />
              <stop offset="100%" stopColor="#071538" />
            </radialGradient>
            <radialGradient id="shade" cx="35%" cy="30%" r="80%">
              <stop offset="0%" stopColor="#fff" stopOpacity=".18" />
              <stop offset="45%" stopColor="#fff" stopOpacity="0" />
              <stop offset="85%" stopColor="#000" stopOpacity=".35" />
              <stop offset="100%" stopColor="#000" stopOpacity=".6" />
            </radialGradient>
            <radialGradient id="air" cx="50%" cy="50%" r="50%">
              <stop offset="86%" stopColor="#4aa3ff" stopOpacity="0" />
              <stop offset="92%" stopColor="#4aa3ff" stopOpacity=".35" />
              <stop offset="100%" stopColor="#4aa3ff" stopOpacity="0" />
            </radialGradient>
            <clipPath id="ball">
              <circle cx={cx} cy={H / 2} r={R} />
            </clipPath>
          </defs>

          {(mounted ? STARS : []).map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={0.25 + (i % 5) * 0.1} />
          ))}
          <circle cx={cx} cy={H / 2} r={R * 1.16} fill="url(#air)" className="pointer-events-none" />
          <circle cx={cx} cy={H / 2} r={R} fill="url(#ocean)" />

          <g clipPath="url(#ball)">
            <path d={mounted ? graticule(P) : ""} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth={0.8} />
            {shapes.map(({ c, d }) => {
              const own = color(c.id);
              const mine = !!myGang && state.get(c.id)?.owner === myGang;
              const on = sel === c.id || hover === c.id;
              return (
                <path
                  key={c.id}
                  data-country={c.id}
                  d={d}
                  fill={own ?? (on ? "#e9f1ff" : "#c9d6e8")}
                  fillOpacity={own ? (on ? 1 : 0.9) : on ? 1 : 0.88}
                  stroke={sel === c.id ? "#fff" : mine ? "#fff" : "rgba(20,40,90,.55)"}
                  strokeWidth={sel === c.id ? 2.2 : mine ? 1.4 : 0.6}
                  className="cursor-pointer"
                  onPointerEnter={() => setHover(c.id)}
                  onPointerLeave={() => setHover((h) => (h === c.id ? null : h))}
                  onClick={() => pick(c.id)}
                />
              );
            })}
            {/* Islas y países pequeños: un punto */}
            {marks
              .filter((m) => !m.c.g.length)
              .map(({ c, x, y }) => (
                <circle
                  key={c.id}
                  data-country={c.id}
                  cx={x}
                  cy={y}
                  r={sel === c.id ? 6 : hover === c.id ? 5 : 3.2}
                  fill={color(c.id) ?? "rgba(233,241,255,.75)"}
                  stroke={sel === c.id ? "#fff" : "rgba(10,25,60,.6)"}
                  strokeWidth={0.8}
                  className="cursor-pointer"
                  onPointerEnter={() => setHover(c.id)}
                  onPointerLeave={() => setHover((h) => (h === c.id ? null : h))}
                  onClick={() => pick(c.id)}
                />
              ))}
            {/* Banderas en los países con dueño y corona en las capitales */}
            {marks
              .filter((m) => state.get(m.c.id)?.owner)
              .map(({ c, x, y }) => (
                <text key={`f${c.id}`} x={x} y={y} fontSize={state.get(c.id)?.capital ? 22 : 16} textAnchor="middle" dominantBaseline="middle" className="pointer-events-none">
                  {state.get(c.id)?.capital ? "👑" : gangById.get(state.get(c.id)!.owner!)?.emoji}
                </text>
              ))}
          </g>
          {/* Luz y sombra: lo que da sensación de bola */}
          <circle cx={cx} cy={H / 2} r={R} fill="url(#shade)" className="pointer-events-none" />

          {/* País elegido: anillo que late */}
          {selM && (
            <g className="pointer-events-none">
              <circle cx={selM.x} cy={selM.y} r={14} fill="none" stroke="#fff" strokeWidth={2.5} className="globe-ping" />
              <circle cx={selM.x} cy={selM.y} r={5} fill="#fff" />
            </g>
          )}
          {/* Nombre al pasar por encima */}
          {hoverC && hoverM && hover !== sel && (
            <g className="pointer-events-none">
              <rect x={hoverM.x - 90} y={hoverM.y - 52} width={180} height={34} rx={17} fill="rgba(0,0,0,.78)" />
              <text x={hoverM.x} y={hoverM.y - 30} textAnchor="middle" fontSize={16} fontWeight={600} fill="#fff">
                {flag(hoverC.id)} {hoverC.name.length > 18 ? hoverC.name.slice(0, 17) + "…" : hoverC.name}
              </text>
            </g>
          )}
        </svg>

        {/* Tu pandilla (arriba a la izquierda) */}
        <div className="absolute left-4 top-4 max-w-[calc(100%-2rem)] sm:left-6 sm:top-6">
          {me && empire ? (
            <div className="rounded-[22px] bg-[#0a1230]/85 p-4 ring-1 ring-white/15">
              <p className="flex items-center gap-2 text-[15px] font-semibold">
                <span className="h-3 w-3 rounded-full" style={{ background: me.color }} />
                {me.emoji} {me.name}
              </p>
              <div className="mt-2 flex gap-5">
                <div>
                  <p className="text-[12px] text-white/55">Hucha</p>
                  <p className="flex items-center gap-1 text-[22px] font-bold">
                    {empire.treasury} <Coin size={16} />
                  </p>
                </div>
                <div>
                  <p className="text-[12px] text-white/55">Países</p>
                  <p className="text-[22px] font-bold">
                    {empire.count}
                    <span className="text-[15px] text-white/50"> / {empire.max}</span>
                  </p>
                </div>
              </div>
              {give ? (
                <div className="mt-3 flex gap-2">
                  <input
                    type="number"
                    min={MIN_DONATION}
                    step={10}
                    value={amount}
                    autoFocus
                    onChange={(e) => setAmount(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                    className="w-20 rounded-full bg-white/10 px-3 py-1.5 text-[15px] outline-none ring-1 ring-white/20 focus:ring-white/50"
                  />
                  <button onClick={doDonate} disabled={pending || amount < MIN_DONATION || amount > balance} className="game-cta rounded-full px-4 py-1.5 text-[14px] font-semibold disabled:opacity-40">
                    Poner
                  </button>
                </div>
              ) : (
                <button onClick={() => (sounds.pop(), setGive(true))} className="mt-3 w-full rounded-full bg-white/15 px-4 py-1.5 text-[14px] font-semibold hover:bg-white/25">
                  + Poner monedas en la hucha
                </button>
              )}
              {give && <p className="mt-1.5 text-[12px] text-white/50">Tienes {balance} monedas</p>}
            </div>
          ) : (
            <Link href="/juego/pandillas" className="block rounded-[22px] bg-[#0a1230]/85 p-4 ring-1 ring-white/15 hover:bg-black/55">
              <p className="text-[15px] font-semibold">👥 Aún no tienes pandilla</p>
              <p className="mt-1 text-[13px] text-white/65">El mundo se conquista en equipo.</p>
              <span className="mt-2 inline-block text-[14px] font-semibold text-[#5eb0ff]">Unirme o crear una ›</span>
            </Link>
          )}
        </div>

        {/* Acercar / alejar */}
        <div className="absolute bottom-16 right-4 flex flex-col overflow-hidden rounded-2xl bg-[#0a1230]/85 ring-1 ring-white/15 lg:bottom-4 lg:right-[396px]">
          <button onClick={() => zoomBy(1.4)} className="grid h-11 w-11 place-items-center text-[22px] hover:bg-white/10" aria-label="Acercar">
            +
          </button>
          <button onClick={() => zoomBy(1 / 1.4)} className="grid h-11 w-11 place-items-center text-[22px] hover:bg-white/10" aria-label="Alejar">
            −
          </button>
        </div>

        {/* Ir a un continente */}
        <div className="absolute bottom-4 left-4 right-4 flex gap-2 overflow-x-auto [scrollbar-width:none] sm:left-6 lg:right-[460px]">
          {(Object.keys(CONTINENTS) as ContinentId[]).map((c) => (
            <button
              key={c}
              onClick={() => (sounds.pop(), setSel(null), flyTo(CONT_CENTER[c][0], CONT_CENTER[c][1], 1.3))}
              className="shrink-0 rounded-full bg-[#0a1230]/85 px-3.5 py-1.5 text-[13px] font-medium ring-1 ring-white/15 hover:bg-white/20"
            >
              {CONTINENTS[c].emoji} {CONTINENTS[c].name}
            </button>
          ))}
        </div>

        </div>

        {/* Panel de la derecha: cómo se juega, o el país elegido */}
        <aside className="border-t border-white/10 bg-[#0a1230]/95 p-6 lg:absolute lg:bottom-4 lg:right-4 lg:top-4 lg:w-[360px] lg:overflow-y-auto lg:rounded-[26px] lg:border-0 lg:ring-1 lg:ring-white/15">
          {!selC || !selS ? (
            <HowTo hasGang={!!me} />
          ) : (
            <div key={selC.id} className="cr-rise space-y-4">
              <button onClick={() => setSel(null)} className="text-[13px] text-white/55 hover:text-white">
                ‹ Cómo se juega
              </button>
              <div>
                <p className="text-[64px] leading-none">{flag(selC.id)}</p>
                <h3 className="mt-2 text-[28px] font-bold leading-tight tracking-[-0.02em]">{selC.name}</h3>
                <p className="mt-1 text-[15px] text-white/65">
                  {selS.owner ? (
                    <>
                      Es de{" "}
                      <b className="text-white">
                        {gangById.get(selS.owner)?.emoji} {gangById.get(selS.owner)?.name}
                      </b>
                      {selS.capital ? " · 👑 su capital" : ""}
                    </>
                  ) : (
                    "🏳️ Libre: no es de nadie"
                  )}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Big label="Da cada día" value={<>+{selS.tribute} <Coin size={16} /></>} />
                <Big label="Cuesta" value={selS.owner === myGang && myGang ? "Vuestro" : selS.protected ? "—" : <>{selS.price} <Coin size={16} /></>} />
              </div>

              {selS.revenge && <p className="rounded-xl bg-[#ff9f0a]/20 px-3 py-2 text-[13px] text-[#ffd08a]">¡Os lo quitaron hace poco! Recuperarlo os sale un 30 % más barato.</p>}

              {selS.owner === myGang && myGang ? (
                <p className="rounded-2xl bg-[#34c759]/20 px-4 py-3 text-[15px] text-[#8ff0b0]">
                  ✓ Es vuestro. Mete {selS.tribute} monedas al día en la hucha. Seguid aprendiendo para que no os lo quiten.
                </p>
              ) : selS.protected ? (
                <p className="rounded-2xl bg-white/10 px-4 py-3 text-[15px] text-white/75">👑 Es su capital y siguen aprendiendo: no se puede conquistar.</p>
              ) : myGang && empire ? (
                <>
                  <button
                    onClick={doConquer}
                    disabled={pending || empire.treasury < selS.price || empire.count >= empire.max}
                    className="game-cta w-full rounded-full px-5 py-3.5 text-[17px] font-bold transition hover:scale-[1.02] disabled:opacity-40 disabled:hover:scale-100"
                  >
                    {pending ? "Conquistando…" : `🚩 Conquistar por ${selS.price}`}
                  </button>
                  {empire.count >= empire.max ? (
                    <p className="text-[13px] text-white/60">Ya tenéis {empire.max} países, el máximo para {empire.members} {empire.members === 1 ? "persona" : "personas"}. Cuantos más seáis en la pandilla, más países podéis tener.</p>
                  ) : empire.treasury < selS.price ? (
                    <p className="text-[13px] text-white/60">
                      A la hucha le faltan <b className="text-white">{selS.price - empire.treasury}</b> monedas. Poned más entre todos (arriba a la izquierda).
                    </p>
                  ) : null}
                </>
              ) : (
                <Link href="/juego/pandillas" className="game-cta block rounded-full px-5 py-3.5 text-center text-[16px] font-bold">
                  Únete a una pandilla para conquistar
                </Link>
              )}
              {selS.owner && selS.owner !== myGang && !selS.protected && (
                <p className="text-[13px] text-white/50">Cuanto más aprenden sus dueños, más caro es. Si dejan de aprender, se abarata.</p>
              )}
            </div>
          )}
        </aside>
      </div>

      {won && (
        <Walkout
          color="#34c759"
          clues={[
            { small: "Nueva conquista", big: CONTINENTS[BY_ID.get(won.id)!.c].name },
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

function HowTo({ hasGang }: { hasGang: boolean }) {
  const steps = [
    ["💰", "Llenad la hucha", "Cada uno de la pandilla pone monedas en la hucha común."],
    ["🚩", "Conquistad países", "Gira el mundo, toca un país y cómpralo con la hucha."],
    ["📈", "Cobrad cada día", "Cada país mete monedas en la hucha todos los días."],
    ["📚", "Seguid aprendiendo", "Si vuestra pandilla deja de aprender, otras os pueden quitar los países."],
  ];
  return (
    <div>
      <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">Cómo se juega</p>
      <ol className="mt-4 space-y-4">
        {steps.map(([e, t, d], i) => (
          <li key={t} className="flex gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/10 text-[22px]">{e}</span>
            <span>
              <b className="block text-[16px]">
                {i + 1}. {t}
              </b>
              <span className="text-[14px] leading-snug text-white/65">{d}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-5 rounded-2xl bg-white/10 px-4 py-3 text-center text-[14px] font-medium">
        👆 {hasGang ? "Arrastra el mundo para girarlo y toca un país" : "Primero únete a una pandilla (arriba a la izquierda)"}
      </p>
    </div>
  );
}

function Big({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/[.07] px-4 py-3">
      <p className="text-[12px] text-white/55">{label}</p>
      <p className="mt-0.5 flex items-center gap-1 text-[22px] font-bold">{value}</p>
    </div>
  );
}
