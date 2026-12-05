"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { haptic, sounds } from "@/lib/fx";
import WORLD_DATA from "@/lib/world-data.json";
import type { Country } from "@/lib/world-rules";
import { TEAMS, type TeamId } from "@/lib/vm-rules";

/** País tal y como lo pinta el mapa. */
export type GlobeCountry = { id: string; owner: TeamId | null; capital: boolean; defense: number; max: number; progress: number };

const WORLD = WORLD_DATA as Country[];
const BY_ID = new Map(WORLD.map((c) => [c.id, c]));
const W = 1000;
const H = 640;
const BASE_R = 270;
const RAD = Math.PI / 180;
type View = { lam: number; phi: number; z: number };

function projector(v: View) {
  const R = BASE_R * v.z;
  const s0 = Math.sin(v.phi * RAD);
  const c0 = Math.cos(v.phi * RAD);
  return (lon: number, lat: number): [number, number, boolean] => {
    const l = (lon - v.lam) * RAD;
    const p = lat * RAD;
    const cp = Math.cos(p);
    const x = cp * Math.sin(l);
    const y = c0 * Math.sin(p) - s0 * cp * Math.cos(l);
    const front = s0 * Math.sin(p) + c0 * cp * Math.cos(l) >= 0;
    if (front) return [W / 2 + x * R, H / 2 - y * R, true];
    const k = 1 / (Math.hypot(x, y) || 1);
    return [W / 2 + x * k * R, H / 2 - y * k * R, false];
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
const clampView = (n: View): View => ({ lam: ((((n.lam + 180) % 360) + 360) % 360) - 180, phi: Math.max(-75, Math.min(75, n.phi)), z: Math.max(0.85, Math.min(4, n.z)) });
const noop = () => () => {};

/**
 * El globo de «La vuelta al mundo», minimalista: océano negro azulado, países en gris
 * y los de cada equipo en su color. Se gira arrastrando y se elige un país tocándolo.
 */
export default function VmGlobe({
  countries,
  myTeam,
  selected,
  onSelect,
  focus,
}: {
  countries: GlobeCountry[];
  myTeam: TeamId | null;
  selected: string | null;
  onSelect: (id: string) => void;
  focus?: string | null;
}) {
  // El dibujo se adapta a la forma de la caja: el globo llena el lado más corto
  const [box, setBox] = useState({ w: W, h: H });
  useEffect(() => {
    const el = svg.current!;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const a = r.width / r.height;
      // En el móvil (caja alta) el globo ocupa todo el ancho, aunque el borde se corte un poco
      setBox(a >= 1 ? { w: H * a, h: H } : { w: H * 0.86, h: (H * 0.86) / a });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const state = useMemo(() => new Map(countries.map((c) => [c.id, c])), [countries]);
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const home = useMemo(() => BY_ID.get(myTeam ? TEAMS[myTeam].capital : "ES")?.ll ?? [10, 40], [myTeam]);
  const [view, setView] = useState<View>({ lam: home[0], phi: Math.max(-40, Math.min(45, home[1])), z: 1 });
  const v = useRef(view);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const vel = useRef({ lam: 0, phi: 0 });
  const fly = useRef<{ from: View; to: View; t0: number } | null>(null);
  const idle = useRef(0);
  const [hover, setHover] = useState<string | null>(null);
  const busy = useRef(false);
  useEffect(() => {
    busy.current = !!hover || !!selected;
  }, [hover, selected]);

  useEffect(() => {
    let raf = 0;
    const set = (n: View) => {
      v.current = clampView(n);
      setView(v.current);
    };
    const tick = (now: number) => {
      const cur = v.current;
      if (fly.current) {
        if (fly.current.t0 < 0) fly.current.t0 = now;
        const { from, to, t0 } = fly.current;
        const k = Math.min(1, (now - t0) / 850);
        const e = 1 - Math.pow(1 - k, 3);
        let dl = to.lam - from.lam;
        if (dl > 180) dl -= 360;
        if (dl < -180) dl += 360;
        set({ lam: from.lam + dl * e, phi: from.phi + (to.phi - from.phi) * e, z: from.z + (to.z - from.z) * e });
        if (k >= 1) {
          fly.current = null;
          idle.current = now;
        }
      } else if (!drag.current && (Math.abs(vel.current.lam) > 0.02 || Math.abs(vel.current.phi) > 0.02)) {
        set({ ...cur, lam: cur.lam + vel.current.lam, phi: cur.phi + vel.current.phi });
        vel.current.lam *= 0.92;
        vel.current.phi *= 0.92;
        idle.current = now;
      } else if (!drag.current && !busy.current && now - idle.current > 3000) set({ ...cur, lam: cur.lam + 0.04 });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const el = svg.current!;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      v.current = clampView({ ...v.current, z: v.current.z * Math.exp(-e.deltaY * 0.01) });
      setView(v.current);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  function flyTo(lon: number, lat: number, z = v.current.z) {
    vel.current = { lam: 0, phi: 0 };
    fly.current = { from: v.current, to: { lam: lon, phi: Math.max(-60, Math.min(60, lat)), z }, t0: -1 };
  }
  // Volar al país que se pide desde fuera (la lista «A punto de caer»)
  useEffect(() => {
    if (!focus) return;
    const c = BY_ID.get(focus);
    if (c) flyTo(c.ll[0], c.ll[1], Math.max(v.current.z, c.t <= 2 ? 2.2 : c.t === 3 ? 1.6 : 1.25));
  }, [focus]);

  function pick(id: string) {
    if (drag.current?.moved) return;
    const c = BY_ID.get(id);
    if (!c) return;
    sounds.pop();
    haptic(8);
    onSelect(id);
    flyTo(c.ll[0], c.ll[1], Math.max(v.current.z, c.t <= 2 ? 2.2 : c.t === 3 ? 1.6 : 1.25));
  }
  function onDown(e: React.PointerEvent) {
    fly.current = null;
    vel.current = { lam: 0, phi: 0 };
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
  }
  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !e.buttons) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
    if (!d.moved) (e.target as Element).setPointerCapture?.(e.pointerId);
    d.moved = true;
    const units = box.w / svg.current!.getBoundingClientRect().width;
    const k = (units / (BASE_R * v.current.z)) * 57.3;
    vel.current = { lam: -dx * k, phi: dy * k };
    d.x = e.clientX;
    d.y = e.clientY;
    v.current = clampView({ ...v.current, lam: v.current.lam - dx * k, phi: v.current.phi + dy * k });
    setView(v.current);
  }
  function onUp() {
    idle.current = performance.now();
    setTimeout(() => (drag.current = null), 0);
  }
  function zoom(f: number) {
    sounds.pop();
    flyTo(v.current.lam, v.current.phi, Math.max(0.85, Math.min(4, v.current.z * f)));
  }

  const P = projector(view);
  const R = BASE_R * view.z;
  const fill = (c: GlobeCountry | undefined, on: boolean) => {
    if (c?.owner) return TEAMS[c.owner].color;
    return on ? "#56607a" : "#2b3347";
  };
  const shapes = (mounted ? WORLD : [])
    .filter((c) => c.g.length)
    .map((c) => ({ c, d: c.g.map((r) => ringPath(r, P)).join("") }))
    .filter((x) => x.d);
  const marks = (mounted ? WORLD : [])
    .map((c) => {
      const [x, y, f] = P(c.ll[0], c.ll[1]);
      return { c, x, y, f };
    })
    .filter((m) => m.f);
  const selM = selected ? marks.find((m) => m.c.id === selected) : null;
  const hovM = hover && hover !== selected ? marks.find((m) => m.c.id === hover) : null;

  return (
    <div className="relative h-full">
      <svg
        ref={svg}
        viewBox={`${W / 2 - box.w / 2} ${H / 2 - box.h / 2} ${box.w} ${box.h}`}
        className="block h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
        preserveAspectRatio="xMidYMid slice"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="img"
        aria-label="Mapa del mundo con los países de cada equipo"
      >
        <defs>
          <radialGradient id="vm-ocean" cx="40%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#14213d" />
            <stop offset="100%" stopColor="#070b17" />
          </radialGradient>
          <radialGradient id="vm-rim" cx="50%" cy="50%" r="50%">
            <stop offset="88%" stopColor="#4d8dff" stopOpacity="0" />
            <stop offset="95%" stopColor="#4d8dff" stopOpacity=".22" />
            <stop offset="100%" stopColor="#4d8dff" stopOpacity="0" />
          </radialGradient>
          <clipPath id="vm-ball">
            <circle cx={W / 2} cy={H / 2} r={R} />
          </clipPath>
        </defs>
        <circle cx={W / 2} cy={H / 2} r={R * 1.12} fill="url(#vm-rim)" className="pointer-events-none" />
        <circle cx={W / 2} cy={H / 2} r={R} fill="url(#vm-ocean)" stroke="rgba(255,255,255,.08)" />
        <g clipPath="url(#vm-ball)">
          {shapes.map(({ c, d }) => {
            const s = state.get(c.id);
            const on = selected === c.id || hover === c.id;
            const mineProgress = !s?.owner && (s?.progress ?? 0) > 0 && myTeam;
            return (
              <path
                key={c.id}
                data-country={c.id}
                d={d}
                fill={fill(s, on)}
                fillOpacity={s?.owner ? (on ? 1 : 0.86) : 1}
                stroke={selected === c.id ? "#fff" : mineProgress ? TEAMS[myTeam!].color : "rgba(7,11,23,.9)"}
                strokeWidth={selected === c.id ? 2.4 : mineProgress ? 1.6 : 0.6}
                strokeDasharray={mineProgress && selected !== c.id ? "3 2" : undefined}
                className="cursor-pointer transition-[fill-opacity]"
                onPointerEnter={() => setHover(c.id)}
                onPointerLeave={() => setHover((h) => (h === c.id ? null : h))}
                onClick={() => pick(c.id)}
              />
            );
          })}
          {marks
            .filter((m) => !m.c.g.length)
            .map(({ c, x, y }) => {
              const s = state.get(c.id);
              return (
                <circle
                  key={c.id}
                  data-country={c.id}
                  cx={x}
                  cy={y}
                  r={selected === c.id ? 6 : hover === c.id ? 5 : 3}
                  fill={s?.owner ? TEAMS[s.owner].color : "#56607a"}
                  stroke={selected === c.id ? "#fff" : "rgba(7,11,23,.9)"}
                  strokeWidth={0.8}
                  className="cursor-pointer"
                  onPointerEnter={() => setHover(c.id)}
                  onPointerLeave={() => setHover((h) => (h === c.id ? null : h))}
                  onClick={() => pick(c.id)}
                />
              );
            })}
          {marks
            .filter((m) => state.get(m.c.id)?.capital)
            .map(({ c, x, y }) => (
              <g key={`cap${c.id}`} className="pointer-events-none">
                <circle cx={x} cy={y} r={7} fill="#fff" />
                <circle cx={x} cy={y} r={3.5} fill={TEAMS[state.get(c.id)!.owner!].color} />
              </g>
            ))}
        </g>
        {selM && (
          <g className="pointer-events-none">
            <circle cx={selM.x} cy={selM.y} r={14} fill="none" stroke="#fff" strokeWidth={2} className="globe-ping" />
          </g>
        )}
        {hovM && (
          <g className="pointer-events-none">
            <rect x={hovM.x - 80} y={hovM.y - 46} width={160} height={30} rx={15} fill="rgba(0,0,0,.8)" />
            <text x={hovM.x} y={hovM.y - 26} textAnchor="middle" fontSize={15} fontWeight={600} fill="#fff">
              {hovM.c.name.length > 18 ? hovM.c.name.slice(0, 17) + "…" : hovM.c.name}
            </text>
          </g>
        )}
      </svg>
      <div className="absolute bottom-4 right-4 flex flex-col gap-2">
        {[
          ["+", 1.5],
          ["−", 1 / 1.5],
        ].map(([t, f]) => (
          <button
            key={t as string}
            type="button"
            onClick={() => zoom(f as number)}
            className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-[20px] font-light text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            aria-label={t === "+" ? "Acercar" : "Alejar"}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
