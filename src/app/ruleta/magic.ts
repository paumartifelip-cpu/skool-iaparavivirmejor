/**
 * Polvo mágico del árbol: chispas, luz que se junta y el cometa que sube encendiendo las bombillas.
 * Todo en un solo lienzo que aparece cuando hace falta y se quita solo; con «reducir movimiento» no pinta nada.
 */
type Point = { x: number; y: number };
type Bit = Point & { vx: number; vy: number; g: number; drag: number; age: number; life: number; size: number; tint: number };

const TINTS = ["255,214,110", "255,255,255", "120,196,255"];
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let cv: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let glows: HTMLCanvasElement[] = [];
let bits: Bit[] = [];
/** Cada uno se llama en cada fotograma hasta que devuelve false. */
let jobs: ((dt: number) => boolean)[] = [];
let dpr = 1;
let last = 0;

function glow(rgb: string) {
  const g = document.createElement("canvas");
  g.width = g.height = 64;
  const c = g.getContext("2d")!;
  const r = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.18, `rgba(${rgb},.95)`);
  r.addColorStop(0.45, `rgba(${rgb},.28)`);
  r.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = r;
  c.fillRect(0, 0, 64, 64);
  return g;
}

function frame(t: number) {
  if (!cv || !ctx) return;
  const dt = Math.min(0.034, (t - last) / 1000);
  last = t;
  jobs = jobs.filter((j) => j(dt));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  ctx.globalCompositeOperation = "lighter";
  bits = bits.filter((b) => (b.age += dt) < b.life);
  for (const b of bits) {
    const d = Math.exp(-b.drag * dt);
    b.vx *= d;
    b.vy = b.vy * d + b.g * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const p = b.age / b.life;
    const s = b.size * (1 - p * 0.7);
    ctx.globalAlpha = Math.min(1, (1 - p) * 1.6);
    ctx.drawImage(glows[b.tint], b.x - s, b.y - s, s * 2, s * 2);
  }
  if (bits.length || jobs.length) requestAnimationFrame(frame);
  else {
    cv.remove();
    cv = ctx = null;
  }
}

function wake() {
  if (calm()) return false;
  if (cv) return true;
  cv = document.createElement("canvas");
  ctx = cv.getContext("2d");
  if (!ctx) {
    cv = null;
    return false;
  }
  if (!glows.length) glows = TINTS.map(glow);
  dpr = Math.min(1.5, devicePixelRatio || 1);
  cv.width = innerWidth * dpr;
  cv.height = innerHeight * dpr;
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:65";
  document.body.appendChild(cv);
  last = performance.now();
  requestAnimationFrame(frame);
  return true;
}

const add = (b: Partial<Bit> & Point) => bits.length < 420 && bits.push({ vx: 0, vy: 0, g: 0, drag: 1.4, age: 0, life: 0.9, size: 9, tint: Math.random() < 0.7 ? 0 : 1, ...b });

/** Estallido de chispas. «up» las lanza hacia arriba (fuente); «tint» 1 = nieve. */
export function sparks(at: Point, n: number, o: { speed?: number; up?: number; g?: number; life?: number; size?: number; tint?: number; flat?: number } = {}) {
  if (!wake()) return;
  const { speed = 380, up = 0, g = 260, life = 1.1, size = 11, tint, flat = 1 } = o;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.25 + Math.random() * 0.75);
    add({ ...at, vx: Math.cos(a) * v, vy: Math.sin(a) * v * flat - up * (0.4 + Math.random() * 0.6), g, life: life * (0.5 + Math.random() * 0.7), size: size * (0.4 + Math.random() * 0.8), ...(tint === undefined ? {} : { tint }) });
  }
}

/** Luz que llega de todas partes y se mete en un punto, cada vez más deprisa. */
export function gather(at: Point, seconds: number) {
  if (!wake()) return;
  let t = 0;
  let owed = 0;
  jobs.push((dt) => {
    t += dt;
    owed += dt * (18 + (t / seconds) * 90);
    for (; owed > 1; owed--) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.min(innerWidth, innerHeight) * (0.35 + Math.random() * 0.25);
      const life = 0.55;
      add({ x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r, vx: (-Math.cos(a) * r) / life, vy: (-Math.sin(a) * r) / life, drag: 0, life, size: 8 });
    }
    return t < seconds;
  });
}

/** Estela de chispas que sigue a un elemento mientras vuela. */
export function trail(el: Element, seconds: number) {
  if (!wake()) return;
  let t = 0;
  jobs.push((dt) => {
    t += dt;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 3; i++) add({ x: r.left + Math.random() * r.width, y: r.top + r.height * (0.4 + Math.random() * 0.6), vy: 40, g: 120, life: 0.8, size: 8 });
    return t < seconds && el.isConnected;
  });
}

/** Un cometa sale del regalo y sube dando vueltas al árbol hasta «toY». Al llegar llama a «done». */
export function climb(tree: DOMRect, from: Point, toY: number, seconds: number, done: (at: Point) => void) {
  const cx = tree.left + tree.width / 2;
  if (!wake()) return done({ x: cx, y: toY });
  let t = 0;
  const turns = 1.5 + ((from.y - toY) / tree.height) * 1.6;
  const side = from.x < cx ? -1 : 1;
  jobs.push((dt) => {
    t = Math.min(1, t + dt / seconds);
    const e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    const y = from.y + (toY - from.y) * e;
    // El árbol es un triángulo: arriba las vueltas son más cerradas
    const half = tree.width * 0.52 * Math.max(0.02, Math.min(1, (y - tree.top - tree.height * 0.06) / (tree.height * 0.8)));
    const a = e * turns * Math.PI * 2;
    const near = Math.min(1, t * 5);
    const spin = cx + side * Math.cos(a) * half;
    const x = from.x + (spin - from.x) * near;
    const behind = near === 1 && Math.sin(a) < -0.2;
    add({ x, y, drag: 0, life: 0.3, size: behind ? 16 : 46, tint: 0 });
    for (let i = 0; i < (behind ? 1 : 5); i++) add({ x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 60, vy: 20 + Math.random() * 40, g: 60, life: 1.1, size: 4 + Math.random() * 8 });
    if (t < 1) return true;
    done({ x, y });
    return false;
  });
}
