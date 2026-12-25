import { fit } from "./motion";

type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; color: string; g: number };
type Rocket = { x: number; y: number; vy: number; top: number; look: number; size: number };

const PALETTES = [["#f7d150", "#fffdf6"], ["#5db8ea", "#fffdf6"], ["#ff8a5c", "#f7d150"], ["#f7d150", "#ff8a5c"], ["#5db8ea", "#f7d150"]];
const TAU = Math.PI * 2;
/** Tope de chispas a la vez: en móviles sencillos sigue fluido. */
const MOST = 900;

/** Fuegos artificiales (Fiesta.tsx): cohetes que suben con estela y estallan en bola, en anillo o en palmera. */
export function fuegos(cv: HTMLCanvasElement) {
  const c = fit(cv);
  if (!c) return { launch: () => {}, burst: () => {}, stop: () => {} };
  const W = innerWidth;
  const H = innerHeight;
  const unit = Math.min(W, H);
  let sparks: Spark[] = [];
  let rockets: Rocket[] = [];
  let last = performance.now();
  let id = 0;

  const add = (s: Spark) => sparks.length < MOST && sparks.push(s);
  const burst = (x: number, y: number, look = Math.floor(Math.random() * 15), size = 1) => {
    const [a, b] = PALETTES[look % PALETTES.length];
    const shape = look % 3;
    const n = Math.round((shape === 1 ? 54 : 84) * Math.min(1.25, size));
    for (let i = 0; i < n; i++) {
      const at = (i / n) * TAU;
      const v = unit * size * (shape === 1 ? 0.92 : shape === 2 ? 0.5 + Math.random() * 0.45 : Math.sqrt(Math.random()) * 1.05);
      add({ x, y, vx: Math.cos(at) * v, vy: Math.sin(at) * v - (shape === 2 ? unit * 0.18 : 0), age: 0, life: (shape === 2 ? 2 : 1.35) * (0.75 + Math.random() * 0.5), size: unit * 0.0075 * (0.7 + Math.random() * 0.7), color: i % 3 ? a : b, g: unit * (shape === 2 ? 0.42 : 0.24) });
    }
  };
  const draw = (t: number) => {
    const dt = Math.min(0.034, (t - last) / 1000);
    last = t;
    // En vez de borrar, se apaga poco a poco: así cada chispa deja estela
    c.globalCompositeOperation = "destination-out";
    c.globalAlpha = 1 - Math.exp(-7.5 * dt);
    c.fillStyle = "#000";
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "source-over";
    rockets = rockets.filter((r) => {
      r.y += r.vy * dt;
      r.vy += H * 0.5 * dt;
      c.globalAlpha = 1;
      c.fillStyle = "#fff4c9";
      c.beginPath();
      c.arc(r.x, r.y, unit * 0.007, 0, TAU);
      c.fill();
      add({ x: r.x, y: r.y, vx: (Math.random() - 0.5) * 30, vy: 60, age: 0, life: 0.5, size: unit * 0.004, color: "#f7d150", g: 80 });
      if (r.y > r.top && r.vy < -H * 0.08) return true;
      burst(r.x, r.y, r.look, r.size);
      return false;
    });
    sparks = sparks.filter((s) => (s.age += dt) < s.life);
    for (const s of sparks) {
      const drag = Math.exp(-2.3 * dt);
      s.vx *= drag;
      s.vy = s.vy * drag + s.g * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const p = s.age / s.life;
      c.globalAlpha = p > 0.65 ? ((1 - p) / 0.35) * (Math.random() < 0.3 ? 0.4 : 1) : 1;
      c.fillStyle = s.color;
      c.beginPath();
      c.arc(s.x, s.y, s.size * (1 - p * 0.5), 0, TAU);
      c.fill();
    }
    id = requestAnimationFrame(draw);
  };
  id = requestAnimationFrame(draw);
  return {
    /** Sube un cohete. x e y, en partes de la pantalla (0 a 1): por dónde sube y dónde estalla. Tarda más o menos un segundo. */
    launch: (x: number, y: number, look = Math.floor(Math.random() * 15), size = 0.8) => {
      rockets.push({ x: W * x, y: H + 10, vy: -H * (1.25 - y * 0.75), top: H * y, look, size });
    },
    burst: (x: number, y: number, look?: number, size?: number) => burst(W * x, H * y, look, size),
    stop: () => cancelAnimationFrame(id),
  };
}
