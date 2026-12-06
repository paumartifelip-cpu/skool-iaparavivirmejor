"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { haptic, sounds } from "@/lib/core/fx";
import WORLD_DATA from "@/lib/game/world-data.json";
import type { Country } from "@/lib/game/world-rules";
import { TEAMS, type TeamId } from "@/lib/game/vm-rules";

/** País tal y como lo pinta el mapa. */
export type GlobeCountry = { id: string; owner: TeamId | null; capital: boolean; defense: number; max: number; progress: number; shield?: boolean };

const WORLD = WORLD_DATA as Country[];
const BY_ID = new Map(WORLD.map((c) => [c.id, c]));
const W = 1000;
const H = 640;
const BASE_R = 296;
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
type Box = { x0: number; y0: number; x1: number; y1: number };
/** Contorno de un trozo de país. Vacío si queda detrás del globo o fuera de la pantalla (así, con mucho zoom, solo se dibuja lo que se ve). */
function ringPath(flat: number[], P: ReturnType<typeof projector>, vb?: Box) {
  let d = "";
  let any = false;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < flat.length; i += 2) {
    const [x, y, f] = P(flat[i], flat[i + 1]);
    if (f) any = true;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    d += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
  }
  if (!any) return "";
  if (vb && (x1 < vb.x0 || x0 > vb.x1 || y1 < vb.y0 || y0 > vb.y1)) return "";
  return d + "Z";
}
const MAX_Z = 14;
/** A partir de este zoom se usa el mapa de alta definición (se descarga la primera vez que hace falta). */
const HD_Z = 1.8;
type HD = Record<string, number[][]>;
let hdCache: HD | null = null;
let hdLoading: Promise<HD | null> | null = null;
function loadHD() {
  hdLoading ??= fetch("/world-hd.json")
    .then((r) => (r.ok ? (r.json() as Promise<HD>) : null))
    .then((j) => (hdCache = j))
    .catch(() => null);
  return hdLoading;
}
const clampView = (n: View): View => ({ lam: ((((n.lam + 180) % 360) + 360) % 360) - 180, phi: Math.max(-75, Math.min(75, n.phi)), z: Math.max(0.6, Math.min(MAX_Z, n.z)) });
const noop = () => () => {};
/** Oscurece un color #rrggbb (para el canto de los países, que parezcan en relieve). */
function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${ch(n >> 16)}, ${ch((n >> 8) & 255)}, ${ch(n & 255)})`;
}
const FREE = "#4b515d"; // país libre: gris de «bloqueado», con rayas
const FREE_ON = "#6a7180";
const FREE_EDGE = "#22262c"; // canto y bordes de los libres

/** Líneas de latitud y longitud, para que se note que es una bola que gira. */
const GRID: number[][] = [
  ...[-60, -30, 0, 30, 60].map((lat) => Array.from({ length: 73 }, (_, i) => [-180 + i * 5, lat]).flat()),
  ...Array.from({ length: 12 }, (_, k) => Array.from({ length: 37 }, (_, i) => [-180 + k * 30, -90 + i * 5]).flat()),
];
function linePath(flat: number[], P: ReturnType<typeof projector>) {
  let d = "";
  let pen = false;
  for (let i = 0; i < flat.length; i += 2) {
    const [x, y, f] = P(flat[i], flat[i + 1]);
    if (!f) {
      pen = false;
      continue;
    }
    d += (pen ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    pen = true;
  }
  return d;
}

/**
 * El globo de «La vuelta al mundo», luminoso y con vida: océano azul con reflejo, atmósfera que respira,
 * países libres en claro y los de cada equipo en su color con brillo. Entra girando, se gira arrastrando
 * y se elige un país tocándolo.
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
  // Entrada: empieza pequeño y girado, y vuela hasta la casa de tu equipo
  const [view, setView] = useState<View>({ lam: home[0] - 110, phi: Math.max(-40, Math.min(45, home[1])) - 20, z: 0.62 });
  const v = useRef(view);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const vel = useRef({ lam: 0, phi: 0 });
  const fly = useRef<{ from: View; to: View; t0: number; ms?: number } | null>({
    from: view,
    to: { lam: home[0], phi: Math.max(-40, Math.min(45, home[1])), z: 1 },
    t0: -1,
    ms: 1900,
  });
  const idle = useRef(0);
  const [hover, setHover] = useState<string | null>(null);
  const [hd, setHd] = useState<HD | null>(hdCache);
  const wantHD = view.z >= HD_Z * 0.85;
  useEffect(() => {
    if (!wantHD || hd) return;
    let alive = true;
    void loadHD().then((j) => alive && j && setHd(j));
    return () => {
      alive = false;
    };
  }, [wantHD, hd]);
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
        const k = Math.min(1, (now - t0) / (fly.current.ms ?? 850));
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
  // Dos dedos: pellizcar para acercar o alejar
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d0: number; z0: number } | null>(null);
  const spread = () => {
    const [a, b] = [...touches.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  };
  function onDown(e: React.PointerEvent) {
    fly.current = null;
    vel.current = { lam: 0, phi: 0 };
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.current.size === 2) {
      pinch.current = { d0: spread(), z0: v.current.z };
      if (drag.current) drag.current.moved = true; // que no cuente como tocar un país
      (e.target as Element).setPointerCapture?.(e.pointerId);
      return;
    }
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
  }
  function onMove(e: React.PointerEvent) {
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && touches.current.size === 2) {
      v.current = clampView({ ...v.current, z: pinch.current.z0 * (spread() / pinch.current.d0) });
      setView(v.current);
      return;
    }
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
  function onUp(e: React.PointerEvent) {
    touches.current.delete(e.pointerId);
    if (touches.current.size < 2) pinch.current = null;
    // Si queda un dedo, sigue arrastrando desde donde está (sin saltos)
    const left = touches.current.size === 1 ? [...touches.current.values()][0] : null;
    if (left && drag.current) {
      drag.current.x = left.x;
      drag.current.y = left.y;
      return;
    }
    idle.current = performance.now();
    setTimeout(() => (drag.current = null), 0);
  }
  function zoom(f: number) {
    sounds.pop();
    flyTo(v.current.lam, v.current.phi, Math.max(0.85, Math.min(MAX_Z, v.current.z * f)));
  }

  const P = projector(view);
  const R = BASE_R * view.z;
  const fill = (c: GlobeCountry | undefined, on: boolean) => {
    if (c?.owner) return TEAMS[c.owner].color;
    return on ? FREE_ON : FREE;
  };
  const lift = Math.min(8, Math.max(3.5, 5 * Math.sqrt(view.z))); // alto del relieve
  // Las fronteras del mapa no encajan al milímetro: un trazo gordo del color de cada país tapa los huecos (crece con el zoom)
  const seal = hd && view.z >= HD_Z ? 1.2 + view.z * 0.15 : 1.6 + view.z * 1.6;
  const grid = mounted ? GRID.map((g) => linePath(g, P)).join("") : "";
  const vb: Box = { x0: W / 2 - box.w / 2 - 40, y0: H / 2 - box.h / 2 - 40, x1: W / 2 + box.w / 2 + 40, y1: H / 2 + box.h / 2 + 40 };
  const useHD = hd && view.z >= HD_Z;
  const shapes = (mounted ? WORLD : [])
    .filter((c) => c.g.length)
    .map((c) => ({ c, d: ((useHD && hd[c.id]) || c.g).map((r) => ringPath(r, P, vb)).join("") }))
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
          <radialGradient id="vm-ocean" cx="38%" cy="32%" r="78%">
            <stop offset="0%" stopColor="#6cc4ff" />
            <stop offset="50%" stopColor="#3a92ec" />
            <stop offset="100%" stopColor="#1d5ec7" />
          </radialGradient>
          <radialGradient id="vm-shine" cx="30%" cy="22%" r="42%">
            <stop offset="0%" stopColor="#fff" stopOpacity=".55" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="vm-shade" cx="60%" cy="64%" r="62%">
            <stop offset="60%" stopColor="#0a2a6b" stopOpacity="0" />
            <stop offset="100%" stopColor="#0a2a6b" stopOpacity=".45" />
          </radialGradient>
          <radialGradient id="vm-rim" cx="50%" cy="50%" r="50%">
            <stop offset="82%" stopColor="#8fd3ff" stopOpacity="0" />
            <stop offset="91%" stopColor="#8fd3ff" stopOpacity=".5" />
            <stop offset="100%" stopColor="#8fd3ff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="vm-floor" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#000" stopOpacity=".45" />
            <stop offset="100%" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="vm-pin" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ff7a93" />
            <stop offset="100%" stopColor="#e0244d" />
          </linearGradient>
          <pattern id="vm-lock" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="2.2" height="7" fill="rgba(255,255,255,.1)" />
          </pattern>
          <filter id="vm-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
          <filter id="vm-soft" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
          <clipPath id="vm-ball">
            <circle cx={W / 2} cy={H / 2} r={R} />
          </clipPath>
        </defs>
        {/* Sombra en el suelo, como un globo de juguete */}
        <ellipse cx={W / 2} cy={H / 2 + R * 1.08} rx={R * 0.8} ry={R * 0.09} fill="url(#vm-floor)" className="pointer-events-none" />
        <circle cx={W / 2} cy={H / 2} r={R * 1.16} fill="url(#vm-rim)" className="vm-breathe pointer-events-none" />
        <circle cx={W / 2} cy={H / 2} r={R} fill="url(#vm-ocean)" />
        <g clipPath="url(#vm-ball)">
          <path d={grid} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth={0.7} className="pointer-events-none" />
          {/* Sombra suave de la tierra sobre el mar */}
          <g filter="url(#vm-soft)" className="pointer-events-none" opacity={0.5} transform={`translate(${lift * 0.7} ${lift * 1.8})`}>
            {shapes.map(({ c, d }) => (
              <path key={`s${c.id}`} d={d} fill="#06235e" stroke="#06235e" strokeWidth={seal} />
            ))}
          </g>
          {/* Canto de cada país (debajo y un poco más abajo): da el relieve */}
          <g className="pointer-events-none" transform={`translate(0 ${lift})`}>
            {shapes.map(({ c, d }) => {
              const s = state.get(c.id);
              return <path key={`e${c.id}`} d={d} fill={s?.owner ? shade(TEAMS[s.owner].color, 0.62) : FREE_EDGE} stroke={s?.owner ? shade(TEAMS[s.owner].color, 0.62) : FREE_EDGE} strokeWidth={seal} strokeLinejoin="round" />;
            })}
          </g>
          {/* Brillo de los países de cada equipo */}
          <g filter="url(#vm-glow)" className="pointer-events-none" opacity={0.7}>
            {shapes
              .filter(({ c }) => state.get(c.id)?.owner)
              .map(({ c, d }) => (
                <path key={`g${c.id}`} d={d} fill={TEAMS[state.get(c.id)!.owner!].color} />
              ))}
          </g>
          {/* Bisel de luz arriba de cada país (asoma por el borde de arriba): más relieve */}
          <g className="pointer-events-none" transform={`translate(0 ${hd && view.z >= HD_Z ? -1 : -lift * 0.35})`}>
            {shapes.map(({ c, d }) => (
              <path key={`b${c.id}`} d={d} fill="none" stroke={state.get(c.id)?.owner ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.28)"} strokeWidth={hd && view.z >= HD_Z ? 1.5 : seal + 1.2} strokeLinejoin="round" />
            ))}
          </g>
          {/* Relleno de huecos entre países: cada uno, un poco más gordo y de su color */}
          <g className="pointer-events-none">
            {shapes.map(({ c, d }) => {
              const col = fill(state.get(c.id), false);
              return <path key={`f${c.id}`} d={d} fill={col} stroke={col} strokeWidth={seal} strokeLinejoin="round" />;
            })}
          </g>
          {shapes.map(({ c, d }) => {
            const s = state.get(c.id);
            const on = selected === c.id || hover === c.id;
            const mineProgress = !s?.owner && (s?.progress ?? 0) > 0 && myTeam;
            const col = fill(s, on);
            return (
              <g key={c.id}>
                <path
                  data-country={c.id}
                  d={d}
                  fill={col}
                  stroke={selected === c.id ? "#fff" : mineProgress ? TEAMS[myTeam!].color : s?.owner ? shade(TEAMS[s.owner].color, 0.8) : "#363b44"}
                  strokeWidth={selected === c.id ? 2.6 : mineProgress ? 2 : 0.9}
                  strokeLinejoin="round"
                  strokeDasharray={mineProgress && selected !== c.id ? "4 3" : undefined}
                  className={`cursor-pointer transition-[fill] duration-300 ${mineProgress && selected !== c.id ? "vm-march" : ""}`}
                  onPointerEnter={() => setHover(c.id)}
                  onPointerLeave={() => setHover((h) => (h === c.id ? null : h))}
                  onClick={() => pick(c.id)}
                />
                {/* Libre = bloqueado: rayas encima */}
                {!s?.owner && <path d={d} fill="url(#vm-lock)" className="pointer-events-none" />}
              </g>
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
                  r={selected === c.id ? 6 : hover === c.id ? 5 : 3.4}
                  fill={s?.owner ? TEAMS[s.owner].color : FREE}
                  stroke={selected === c.id ? "#fff" : s?.owner ? shade(TEAMS[s.owner].color, 0.62) : FREE_EDGE}
                  strokeWidth={1.4}
                  className="cursor-pointer"
                  onPointerEnter={() => setHover(c.id)}
                  onPointerLeave={() => setHover((h) => (h === c.id ? null : h))}
                  onClick={() => pick(c.id)}
                />
              );
            })}
          <circle cx={W / 2} cy={H / 2} r={R} fill="url(#vm-shade)" className="pointer-events-none" />
          <circle cx={W / 2} cy={H / 2} r={R} fill="url(#vm-shine)" className="pointer-events-none" />
          {/* Candado en los países grandes que aún no son de nadie */}
          {view.z >= 0.9 &&
            marks
              .filter((m) => m.c.t >= 5 - (view.z >= 1.8 ? 1 : 0) && !state.get(m.c.id)?.owner && m.c.id !== selected && Math.hypot(m.x - W / 2, m.y - H / 2) < R * 0.8)
              .map(({ c, x, y }) => (
                <g key={`l${c.id}`} className="pointer-events-none" transform={`translate(${x} ${y})`}>
                  <circle r={10} fill="rgba(255,255,255,.92)" stroke={FREE_EDGE} strokeWidth={1.2} />
                  <text y={4} textAnchor="middle" fontSize={11}>
                    🔒
                  </text>
                </g>
              ))}
          {/* Chinchetas pequeñas en lo que tu equipo está conquistando */}
          {myTeam &&
            marks
              .filter((m) => !state.get(m.c.id)?.owner && (state.get(m.c.id)?.progress ?? 0) > 0 && m.c.id !== selected)
              .map(({ c, x, y }) => <Pin key={`p${c.id}`} x={x} y={y} s={0.65} color={TEAMS[myTeam].color} />)}
        </g>
        <circle cx={W / 2} cy={H / 2} r={R} fill="none" stroke="rgba(190,230,255,.6)" strokeWidth={1.2} className="pointer-events-none" />
        {selM && (
          <g className="pointer-events-none">
            <circle cx={selM.x} cy={selM.y} r={14} fill="none" stroke="#fff" strokeWidth={2} className="globe-ping" />
            <Pin key={selM.c.id} x={selM.x} y={selM.y} s={1.15} />
          </g>
        )}
        {hovM && (
          <g className="pointer-events-none">
            <rect x={hovM.x - 80} y={hovM.y - 46} width={160} height={30} rx={15} fill="rgba(255,255,255,.95)" />
            <text x={hovM.x} y={hovM.y - 26} textAnchor="middle" fontSize={15} fontWeight={600} fill="#0b1630">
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
            className="grid h-11 w-11 place-items-center rounded-full bg-white/15 text-[22px] font-light text-white ring-1 ring-white/25 backdrop-blur transition hover:scale-110 hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            aria-label={t === "+" ? "Acercar" : "Alejar"}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Chincheta de mapa, con la punta en (x, y). Cae con un rebote al aparecer. */
function Pin({ x, y, s = 1, color }: { x: number; y: number; s?: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className="pointer-events-none">
      <ellipse rx={6} ry={2.2} fill="rgba(0,0,0,.35)" />
      <g className="vm-pin-drop">
        <path d="M0 0 C-3 -7 -12 -13 -12 -23 A12 12 0 1 1 12 -23 C12 -13 3 -7 0 0Z" fill={color ?? "url(#vm-pin)"} stroke="rgba(0,0,0,.15)" strokeWidth={0.8} />
        <circle cy={-23} r={4.6} fill="#fff" />
        <ellipse cx={-4.5} cy={-28} rx={3} ry={2} fill="rgba(255,255,255,.45)" />
      </g>
    </g>
  );
}
