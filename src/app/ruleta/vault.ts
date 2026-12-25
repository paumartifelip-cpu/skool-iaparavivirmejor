import { bombo, coins } from "./bombo";
import { circle, COLORS, fit, flower, FORMS, inOut, out, path, spring, star, type Point } from "./motion";

const TAU = Math.PI * 2;
const DARK = "#060b1f";
/** Cuándo encaja cada anillo de la caja fuerte y cuándo se abre, en segundos. */
export const LOCKS = [6, 7.5, 9];
export const OPENS = 10.2;

type Bit = Point & { vx: number; vy: number; color: string; size: number; at: number; turn: number; form: number };

/** Lo que se pinta detrás de la gala (Gala.tsx): una luz que late, polvo que cae hacia ella, una caja fuerte de tres anillos y los rayos. gordo: en vez de la caja fuerte, el bombo (bombo.ts). */
export function vault(cv: HTMLCanvasElement, gordo = false) {
  const c = fit(cv);
  if (!c) return { flood: () => {}, burst: () => {}, rain: () => {}, stop: () => {} };
  const W = innerWidth;
  const H = innerHeight;
  const far = Math.hypot(W, H);
  const unit = Math.min(W, H * 0.62);
  // En pantalla ancha los anillos son más pequeños: debajo va la frase
  const ring = Math.min(W, H * 0.5);
  const mid = { x: W / 2, y: H * 0.46 };
  const t0 = performance.now();
  let last = 0;
  let id = 0;
  let floods: { at: number; color: string }[] = [{ at: 0, color: DARK }];
  let bits: Bit[] = [];
  let rains = { at: Infinity, lasts: 0 };

  const draw = () => {
    const t = (performance.now() - t0) / 1000;
    const dt = Math.min(0.034, t - last);
    last = t;
    c.clearRect(0, 0, W, H);

    // Colores que llenan la pantalla desde el centro
    for (const f of floods) {
      const u = (t - f.at) / 0.6;
      if (u <= 0) continue;
      const r = u >= 1 ? far : far * inOut(u * 0.5 + 0.1) * Math.min(1, u * 2.4) * 1.3;
      c.fillStyle = f.color;
      c.beginPath();
      path(c, flower, circle, Math.min(1, u * 1.4), mid.x, mid.y, r * 1.2, r * 1.2, u * 0.8, 72);
      c.fill();
    }
    const full = floods.findLastIndex((f) => t - f.at > 0.6);
    if (full > 0) floods = floods.slice(full);

    if (t < OPENS + 0.5) {
      // Polvo dorado que cae en espiral hacia la luz, cada vez más deprisa
      const rush = 0.1 + (t / OPENS) * 0.16;
      for (let i = 0; i < 80; i++) {
        const p = (t * rush * (0.7 + ((i * 37) % 10) / 16) + ((i * 61) % 80) / 80) % 1;
        const a = i * 2.4 + p * 2.2;
        const d = far * 0.55 * (1 - p) ** 1.4;
        c.fillStyle = COLORS[i % 4];
        c.globalAlpha = Math.min(1, p * 4) * Math.min(1, t);
        c.beginPath();
        c.arc(mid.x + Math.cos(a) * d, mid.y + Math.sin(a) * d, unit * (0.004 + (i % 3) * 0.0025), 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;

      // Los tres anillos giran hasta encajar; entonces se ponen dorados
      const open = inOut((t - OPENS) / 0.5);
      if (!gordo) LOCKS.forEach((lock, k) => {
        const g = spring(t - 4.5 - k * 0.14);
        if (g <= 0) return;
        const left = Math.max(0, lock - t);
        const since = t - lock;
        const kick = since > 0 ? Math.exp(-6 * since) * Math.sin(since * 18) : 0;
        const R = ring * (0.2 + k * 0.115) * g * (1 + kick * 0.14) * (1 + open * 5);
        const turn = (k % 2 ? -1 : 1) * (left * 1.5 + left ** 2 * 0.35);
        c.lineWidth = ring * 0.07 * (1 + open * 3);
        c.lineCap = "butt";
        c.strokeStyle = since > 0 ? "#f7d150" : ["#5db8ea", "#2853b0", "#cf5a2a"][k];
        for (let s = 0; s < 6; s++) {
          const a = turn + (s / 6) * TAU - Math.PI / 2;
          // Al encajar, los huecos se cierran
          const gap = 0.16 * (since > 0 ? 1 - Math.min(1, since * 6) * 0.8 : 1);
          c.beginPath();
          c.arc(mid.x, mid.y, R, a + gap, a + TAU / 6 - gap);
          c.stroke();
        }
        if (since > 0 && since < 0.7) {
          c.strokeStyle = "#fffdf6";
          c.lineWidth = unit * 0.05 * (1 - since / 0.7) ** 2;
          c.beginPath();
          c.arc(mid.x, mid.y, R + unit * 0.6 * out(since / 0.7), 0, TAU);
          c.stroke();
        }
      });

      // La luz del centro: late y crece con cada anillo
      const locked = gordo ? 0 : LOCKS.filter((l) => t > l).length;
      const beat = [0.5, 1.6, 2.7, 3.7, ...(gordo ? [] : LOCKS)].reduce((v, b) => (t > b ? v + Math.exp(-5 * (t - b)) : v), 0);
      const z = ring * (0.045 + locked * 0.018) * spring(t - 0.3) * (1 + beat * 0.7) * (gordo ? 1 - inOut((t - 4.2) / 0.4) : 1 + open * 30);
      const halo = c.createRadialGradient(mid.x, mid.y, 0, mid.x, mid.y, Math.max(1, z * 4));
      halo.addColorStop(0, "rgba(255,214,110,.55)");
      halo.addColorStop(1, "rgba(255,214,110,0)");
      c.fillStyle = halo;
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#f7d150";
      c.beginPath();
      path(c, circle, star, Math.min(1, t / 4), mid.x, mid.y, z, z, t * 0.7);
      c.fill();
      if (gordo) bombo(c, t, OPENS, mid, W, H);
    } else {
      // Rayos que giran despacio hasta el final
      c.fillStyle = "rgba(255,253,246,.1)";
      c.beginPath();
      const r = far * out((t - OPENS - 0.5) / 0.8);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU + t * 0.16;
        c.moveTo(mid.x, mid.y);
        c.lineTo(mid.x + Math.cos(a) * r, mid.y + Math.sin(a) * r);
        c.lineTo(mid.x + Math.cos(a + TAU / 28) * r, mid.y + Math.sin(a + TAU / 28) * r);
      }
      c.fill();
    }

    if (t > rains.at && t < rains.at + rains.lasts + 3) coins(c, t - rains.at, rains.lasts, W, H);

    bits = bits.filter((b) => t - b.at < 1.5);
    for (const b of bits) {
      const drag = Math.exp(-1.8 * dt);
      b.vx *= drag;
      b.vy = b.vy * drag + 800 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const u = (t - b.at) / 1.5;
      const z = b.size * (u > 0.6 ? 1 - ((u - 0.6) / 0.4) ** 2 : 1);
      c.fillStyle = b.color;
      c.beginPath();
      path(c, FORMS[b.form], FORMS[b.form], 0, b.x, b.y, z, z, b.turn + t * 5, 30);
      c.fill();
    }
    id = requestAnimationFrame(draw);
  };
  id = requestAnimationFrame(draw);

  const now = () => (performance.now() - t0) / 1000;
  return {
    /** Llena la pantalla con uno o varios colores, uno detrás de otro. */
    flood: (...colors: string[]) => {
      floods = [...floods, ...colors.map((color, i) => ({ at: now() + i * 0.09, color }))];
    },
    burst: (n = 40, force = 1, at: Point = mid) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + Math.random();
        const v = unit * 3 * force * (0.4 + Math.random() * 0.8);
        bits.push({ ...at, vx: Math.cos(a) * v, vy: Math.sin(a) * v - unit * force, color: COLORS[i % 4], size: unit * 0.045 * (0.5 + Math.random()), at: now(), turn: a, form: i % 5 });
      }
    },
    /** Monedas de oro que caen durante «lasts» segundos. */
    rain: (lasts: number) => {
      rains = { at: now(), lasts };
    },
    stop: () => cancelAnimationFrame(id),
  };
}
