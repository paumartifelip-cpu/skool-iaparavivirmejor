import { circle, COLORS, fit, flower, FORMS, inOut, out, path, spring, star } from "./motion";

/** Los tiempos de la gala de Claude Pro, en segundos: los usan el lienzo (aquí) y los textos (GalaClaude.tsx). */
export const COUNT = 3.4;
export const SECS = 10;
/** Se acaba la cuenta y la forma estalla. */
export const BOOM = COUNT + SECS;
/** Van saliendo los siete días, uno cada DAY_GAP. */
export const DAYS = BOOM + 0.5;
export const DAY_GAP = 0.42;
/** Los siete se juntan… */
export const JOIN = DAYS + 7 * DAY_GAP + 0.7;
/** …y revientan en el título. */
export const REVEAL = JOIN + 0.9;

const TAU = Math.PI * 2;
const INK = "#14161f";
/** Colores de la forma grande: en todos se lee bien el número oscuro. */
const HERO = ["#f7d150", "#fffdf6", "#5db8ea"];
const GROUNDS = ["#2853b0", "#14204a", "#b3341c", "#1b3a86"];

type Piece = { x: number; y: number; vx: number; vy: number; form: number; color: string; size: number; turn: number; spin: number; at: number };

/**
 * El dibujo de la gala de Claude Pro: una bolita cae, bota y se va transformando con cada segundo de la cuenta atrás; estalla en siete formas (los
 * siete días) que entran botando, se juntan en una estrella y dejan paso al título. Sin fundidos: todo crece, bota o se transforma (motion.ts).
 */
export function claude(cv: HTMLCanvasElement) {
  const c = fit(cv);
  if (!c) return { burst: () => {}, flood: () => {}, stop: () => {} };
  const W = innerWidth;
  const H = innerHeight;
  const X = W / 2;
  const Y = H / 2;
  const unit = Math.min(W, H * 0.62);
  const R = unit * (W > H ? 0.29 : 0.36);
  const far = Math.hypot(W, H) * 0.62;
  const font = getComputedStyle(document.body).fontFamily;
  const t0 = performance.now();
  const now = () => (performance.now() - t0) / 1000;
  let last = 0;
  let id = 0;
  let ground = "#0b1740";
  let floods: { at: number; color: string }[] = [];
  let pieces: Piece[] = [];

  const flood = (...colors: string[]) => colors.forEach((color, i) => floods.push({ at: now() + i * 0.12, color }));
  const burst = (n: number, power = 1) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.5;
      const v = unit * (0.9 + Math.random() * 1.6) * power;
      pieces.push({ x: X, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, form: i % FORMS.length, color: COLORS[i % COLORS.length], size: unit * (0.02 + Math.random() * 0.045), turn: a, spin: (Math.random() - 0.5) * 9, at: now() });
    }
  };
  const shape = (from: number | typeof star, to: number | typeof star, k: number, x: number, y: number, sx: number, sy: number, turn: number, color: string) => {
    if (sx <= 0 || sy <= 0) return;
    c.beginPath();
    path(c, typeof from === "number" ? FORMS[from] : from, typeof to === "number" ? FORMS[to] : to, k, x, y, sx, sy, turn);
    c.fillStyle = color;
    c.fill();
  };

  /** La forma grande: cae, bota y cambia de forma con cada segundo. */
  const hero = (t: number) => {
    if (t < 1.5) {
      // Tres botes, cada uno más bajo; se aplasta al tocar y se estira al volar
      const hop = [[0, 0.5, 1], [0.5, 1, 0.34], [1, 1.32, 0.12]].find(([a, b]) => t >= a && t < b);
      const floor = Y + R * 0.4;
      if (!hop) return shape(circle, circle, 0, X, floor - (floor - Y) * out((t - 1.32) / 0.18), R * 0.4, R * 0.4, 0, HERO[0]);
      const u = (t - hop[0]) / (hop[1] - hop[0]);
      const up = hop[0] === 0 ? 1 - u * u : 4 * u * (1 - u);
      const near = 1 - Math.min(1, up * 7);
      return shape(circle, circle, 0, X, floor - up * (floor + R) * hop[2] + near * R * 0.1, R * 0.4 * (1 + near * 0.35), R * 0.4 * (1 - near * 0.3 + (hop[0] === 0 ? 0.25 * u * (1 - near) : 0)), 0, HERO[0]);
    }
    if (t < COUNT) {
      // De bolita a píldora, y de píldora a la primera forma
      const wide = spring(t - 1.5);
      const grow = spring(t - 2.5);
      const sx = R * (0.4 + 0.6 * wide);
      const sy = R * (0.4 - 0.12 * wide + 0.72 * grow);
      return shape(circle, FORMS[0], 0, X, Y, sx, sy, Math.sin(t * 9) * 0.03 * grow, HERO[0]);
    }
    const s = t - COUNT;
    const i = Math.min(SECS - 1, Math.floor(s));
    const u = s - i;
    // Cada segundo es más grande que el anterior; los tres últimos, además, tiemblan
    const size = R * (1 + i * 0.028);
    const kick = Math.exp(-6 * u) * Math.cos(16 * u) * 0.2;
    const shake = i >= SECS - 3 ? Math.sin(t * 48) * R * 0.012 * (i - SECS + 4) : 0;
    const gone = t > BOOM - 0.28 ? 1 - 0.55 * inOut((t - BOOM + 0.28) / 0.28) : 1;
    const turn = (i + spring(u)) * (TAU / 10);
    shape(i % 5, (i + 1) % 5, spring(u), X + shake, Y, size * gone * (1 + kick), size * gone * (1 - kick), turn, HERO[i % 3]);
  };

  const days = (t: number) => {
    const ring = Math.min(W * 0.36, H * 0.24);
    const r = Math.min(unit * 0.135, ring * 0.36);
    const join = inOut((t - JOIN) / 0.75);
    for (let i = 0; i < 7; i++) {
      const s = t - DAYS - i * DAY_GAP;
      if (s < 0) continue;
      const a = -Math.PI / 2 + (i / 7) * TAU + (1 - out(s / 0.7)) * -1.6 + join * 3.4;
      const d = ring * spring(s * 0.85) * (1 - join);
      const k = spring(s * 0.9 - 0.1);
      const size = r * spring(s) * (1 + 0.05 * Math.sin(t * 4 + i)) * (1 - join * 0.35);
      const x = X + Math.cos(a) * d;
      const y = Y + Math.sin(a) * d;
      const squash = Math.exp(-5 * s) * 0.35;
      shape(circle, i % 5, k, x, y, size * (1 + squash), size * (1 - squash), (1 - k) * 2 + join * 4, HERO[i % 3]);
      if (join < 0.5) {
        c.fillStyle = INK;
        c.font = `900 ${size * 1.02}px ${font}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(String(i + 1), x, y + size * 0.06);
      }
    }
    // Al juntarse nace una estrella, que se encoge un instante antes de reventar
    const g = t - JOIN - 0.4;
    if (g > 0) {
      const size = R * 1.25 * spring(g * 1.3) * (t > REVEAL - 0.14 ? 0.7 : 1);
      shape(circle, star, spring(g), X, Y, size, size, g * 2.4, HERO[0]);
    }
  };

  /** Mientras se lee el premio, formas en las esquinas que siguen transformándose. */
  const edges = (t: number) => {
    const s = t - REVEAL;
    [[0.02, 0.03], [0.98, 0.2], [0, 0.9], [1, 0.97]].forEach(([x, y], i) => {
      const beat = s * 0.7 + i * 0.3;
      const n = Math.floor(beat);
      const size = unit * 0.13 * spring(s - i * 0.12);
      shape((n + i) % 5, (n + i + 1) % 5, spring((beat - n) * 1.4), x * W, y * H + Math.sin(s * 1.6 + i) * 8, size, size, s * 0.5 + i, COLORS[i % 3]);
    });
  };

  const frame = () => {
    const t = now();
    const dt = Math.min(0.05, t - last);
    last = t;
    c.fillStyle = ground;
    c.fillRect(0, 0, W, H);
    floods = floods.filter((f) => {
      const k = inOut((t - f.at) / 0.55);
      if (k >= 1) {
        ground = f.color;
        c.fillStyle = ground;
        c.fillRect(0, 0, W, H);
        return false;
      }
      if (k > 0) shape(flower, circle, k, X, Y, far * 1.25 * k, far * 1.25 * k, k * 1.5, f.color);
      return true;
    });
    if (t < BOOM) hero(t);
    else if (t < REVEAL) days(t);
    else edges(t);
    pieces = pieces.filter((p) => t - p.at < 1.5);
    for (const p of pieces) {
      p.vx *= 1 - 1.9 * dt;
      p.vy = p.vy * (1 - 1.9 * dt) + unit * 1.3 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.turn += p.spin * dt;
      const size = p.size * (1 - inOut((t - p.at - 0.8) / 0.7));
      shape(p.form, (p.form + 1) % 5, spring((t - p.at) * 0.8), p.x, p.y, size, size, p.turn, p.color);
    }
    id = requestAnimationFrame(frame);
  };
  frame();
  return { burst, flood, stop: () => cancelAnimationFrame(id) };
}

/** El fondo de cada segundo de la cuenta. */
export const groundOf = (i: number) => GROUNDS[i % GROUNDS.length];
