/**
 * Motion graphics de los regalos: formas planas de color que nacen, rebotan y se transforman unas en otras, sin fundidos.
 * stage(): lo que pasa detrás del regalo mientras se abre. wipe(): el cambio de pantalla, tapando y destapando con una forma.
 * Con «reducir movimiento» no se pinta nada y los cambios son directos.
 */
export type Point = { x: number; y: number };
type Form = (a: number) => number;

const TAU = Math.PI * 2;
const NIGHT = "#0b1740";
export const COLORS = ["#f7d150", "#5db8ea", "#cf5a2a", "#fffdf6", "#2853b0"];
/** Fondo de cada regalo: que contraste con su caja. */
const GROUND = ["#2853b0", "#f7d150", "#5db8ea", "#cf5a2a", "#1b3a86"];
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** 0 → 115 % → 100 % en algo más de medio segundo. */
export const spring = (s: number) => (s <= 0 ? 0 : 1 - Math.exp(-7.5 * s) * Math.cos(13 * s));
export const out = (u: number) => 1 - (1 - clamp(u)) ** 3;
export const inOut = (u: number) => ((u = clamp(u)) < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);

/** Todas las formas son un radio según el ángulo: así cualquiera se transforma en cualquiera. */
const polygon = (n: number): Form => (a) => Math.min(1.02, Math.cos(Math.PI / n) / Math.cos(((((a + Math.PI / 2) % (TAU / n)) + TAU / n) % (TAU / n)) - Math.PI / n) + 0.1);
export const star: Form = (a) => {
  const k = Math.abs((((((a + Math.PI / 2) / TAU) * 5) % 1) + 1) % 1 - 0.5) * 2;
  return 0.55 + 0.55 * k ** 1.25;
};
export const circle: Form = () => 0.9;
export const flower: Form = (a) => 0.86 + 0.15 * Math.cos(a * 6);
export const FORMS = [circle, polygon(4), star, polygon(3), flower];

export function path(c: CanvasRenderingContext2D, from: Form, to: Form, k: number, x: number, y: number, sx: number, sy: number, turn: number, steps = 60) {
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TAU;
    const r = from(a) + (to(a) - from(a)) * k;
    const px = Math.cos(a) * r * sx;
    const py = Math.sin(a) * r * sy;
    const X = x + px * cos - py * sin;
    const Y = y + px * sin + py * cos;
    if (i) c.lineTo(X, Y);
    else c.moveTo(X, Y);
  }
  c.closePath();
}

export function fit(cv: HTMLCanvasElement) {
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  cv.width = innerWidth * dpr;
  cv.height = innerHeight * dpr;
  const c = cv.getContext("2d");
  c?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return c;
}

type Disc = { x: number; y: number; at: number; color: string };
type Piece = Point & { vx: number; vy: number; form: Form; color: string; size: number; turn: number; spin: number; at: number; life: number };

/** Escenario de un regalo. «at» es de dónde sale; hit(0..2) son los tres golpes; burst() lo revienta. */
export function stage(cv: HTMLCanvasElement, gift: number, at: Point, box: HTMLElement, beat: number) {
  const c = calm() ? null : fit(cv);
  if (!c) return { hit: () => {}, land: () => {}, slam: () => {}, shake: () => {}, burst: () => {}, stop: () => {} };
  const W = innerWidth;
  const H = innerHeight;
  const far = Math.hypot(W, H) * 1.15;
  const unit = Math.min(W, H * 0.62);
  const mid = { x: W / 2, y: H / 2 };
  const ground = GROUND[gift % GROUND.length];
  const tones = COLORS.filter((x) => x !== ground);
  const font = getComputedStyle(document.body).fontFamily;
  const now = () => performance.now() / 1000;
  const t0 = now();
  let last = t0;
  let id = 0;
  let shaking = 0;
  let hits: number[] = [];
  let boom = 0;
  let discs: Disc[] = [tones[0], tones[1], ground].map((color, i) => ({ ...at, at: t0 + i * 0.085, color }));
  let pieces: Piece[] = [];
  const rings: { x: number; y: number; at: number; color: string; size: number }[] = [];

  const throwPieces = (p: Point, n: number, speed: number, up: number, palette: string[], size: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.5;
      const v = speed * (0.45 + Math.random() * 0.75);
      pieces.push({ ...p, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, form: FORMS[i % FORMS.length], color: palette[i % palette.length], size: size * (0.5 + Math.random() * 0.9), turn: a, spin: (Math.random() - 0.5) * 14, at: now(), life: 1.1 + Math.random() * 0.7 });
    }
  };

  const draw = () => {
    const t = now();
    const dt = Math.min(0.034, t - last);
    last = t;
    c.clearRect(0, 0, W, H);

    // Manchas de color que llenan la pantalla, una detrás de otra
    discs.forEach((d) => {
      const u = (t - d.at) / 0.62;
      if (u <= 0) return;
      const r = far * inOut(u * 0.5 + 0.12) * Math.min(1, u * 2.4) * (u >= 1 ? 1.6 : 1.35);
      c.fillStyle = d.color;
      c.beginPath();
      path(c, flower, circle, clamp(u * 1.4), d.x, d.y, r, r, u * 0.8, 72);
      c.fill();
    });
    // Lo que ya está tapado del todo no se vuelve a pintar
    const full = discs.findLastIndex((d) => t - d.at > 0.62);
    if (full > 0) discs = discs.slice(full);

    // Rayos planos que salen del centro cuando estalla
    if (boom) {
      const s = t - boom - 0.24;
      if (s > 0) {
        const r = far * out(s / 0.7);
        c.fillStyle = "#17307a";
        c.beginPath();
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU + s * 0.22;
          c.moveTo(mid.x, mid.y);
          c.lineTo(mid.x + Math.cos(a) * r, mid.y + Math.sin(a) * r);
          c.lineTo(mid.x + Math.cos(a + TAU / 24) * r, mid.y + Math.sin(a + TAU / 24) * r);
        }
        c.fill();
      }
    }

    // Estela del vuelo: bolitas que se quedan atrás y encogen
    if (t - t0 < 0.66 && Math.random() < dt * 60) {
      const b = box.getBoundingClientRect();
      pieces.push({ x: b.left + b.width * (0.2 + Math.random() * 0.6), y: b.top + b.height * 0.7, vx: 0, vy: 30, form: circle, color: tones[pieces.length % tones.length], size: unit * 0.045 * (0.5 + Math.random()), turn: 0, spin: 0, at: t, life: 0.55 });
    }

    // Anillos: nacen gordos y se afinan hasta desaparecer
    for (const r of rings) {
      const u = (t - r.at) / 0.6;
      if (u <= 0 || u >= 1) continue;
      c.strokeStyle = r.color;
      c.lineWidth = r.size * 0.3 * (1 - u) ** 1.5;
      c.beginPath();
      c.arc(r.x, r.y, r.size * out(u), 0, TAU);
      c.stroke();
    }

    if (shaking && !boom) {
      const s = t - shaking;
      const n = hits.length;
      const since = n ? t - hits[n - 1] : s;
      const kick = n ? Math.exp(-6 * since) * Math.sin(since * 16) : 0;
      // Al final todo se mete en la caja
      const suck = inOut((s - beat * 0.82) / (beat * 0.18));
      const morph = n ? spring(since) : 0;
      const step = Math.max(0, n - 1);

      // Forma grande detrás del regalo: círculo → cuadrado → estrella → flor
      const order = [circle, polygon(4), star, flower];
      const R = unit * (0.47 + n * 0.035) * spring(s) * (1 + kick * 0.12) * (1 - suck);
      c.fillStyle = tones[(n + 1) % tones.length];
      c.beginPath();
      path(c, order[step], order[n], n ? morph : 1, mid.x, mid.y, R * (1 + kick * 0.1), R * (1 - kick * 0.1), s * 0.5 + n * 0.3);
      c.fill();
      c.fillStyle = tones[(n + 2) % tones.length];
      c.beginPath();
      path(c, order[step], order[n], n ? morph : 1, mid.x, mid.y, R * 0.78, R * 0.78, -s * 0.4);
      c.fill();

      // Formas pequeñas en órbita: en cada golpe saltan hacia fuera y cambian
      const N = 10;
      for (let i = 0; i < N; i++) {
        const g = spring(s - i * 0.045);
        if (g <= 0) continue;
        const a = (i / N) * TAU + s * (1.1 + suck * 5);
        const d = unit * 0.62 * g * (1 + kick * 0.3) * (1 - suck);
        const z = unit * (i % 2 ? 0.036 : 0.055) * g * (1 - suck * 0.7);
        c.fillStyle = tones[(i + n) % tones.length];
        c.beginPath();
        path(c, FORMS[(i + step) % 5], FORMS[(i + n) % 5], n ? morph : 1, mid.x + Math.cos(a) * d, mid.y + Math.sin(a) * d * 1.12, z * (1 + kick * 0.4), z * (1 - kick * 0.4), a * 2, 40);
        c.fill();
      }

      // Cuenta atrás: 3, 2, 1. La chapa cambia de forma con cada número y al final cae dentro
      if (n) {
        const z = Math.min(H * 0.085, W * 0.17);
        // En pantalla ancha, a un lado: arriba la taparía el regalo al saltar
        const wide = W > H;
        const x0 = wide ? mid.x - unit * 0.86 : mid.x;
        const y0 = wide ? mid.y - unit * 0.3 : Math.max(z * 1.35, H * 0.13);
        const x = x0 + (mid.x - x0) * suck;
        const y = y0 + (mid.y - y0) * suck;
        const big = (n === 1 ? spring(since) : 1 + kick * 0.5) * (1 - suck);
        const q = kick * 0.28;
        c.fillStyle = NIGHT;
        c.beginPath();
        path(c, order[step], order[n - 1], 1, x, y, z * big * 1.12 * (1 + q), z * big * 1.12 * (1 - q), n === 2 ? 0.12 : 0);
        c.fill();
        c.save();
        c.translate(x, y);
        c.scale(big * (1 + q), big * (1 - q));
        c.rotate(Math.exp(-7 * since) * 0.6 * (n % 2 ? 1 : -1));
        c.fillStyle = "#fffdf6";
        c.font = `900 ${z * (n === 3 ? 0.95 : 1.2)}px ${font}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(String(4 - n), 0, z * 0.06);
        c.restore();
      }
    }

    // Rayitas que salen disparadas y se recogen
    if (boom && t - boom < 0.75) {
      const u = (t - boom) / 0.75;
      c.lineCap = "round";
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * TAU + 0.1;
        const l = unit * (i % 2 ? 0.95 : 1.25);
        const a1 = unit * 0.2 + l * out(u * 1.5);
        const a0 = unit * 0.2 + l * inOut(u);
        c.strokeStyle = COLORS[i % 4];
        c.lineWidth = Math.max(0.1, unit * 0.028 * (1 - u));
        c.beginPath();
        c.moveTo(mid.x + Math.cos(a) * a0, mid.y + Math.sin(a) * a0);
        c.lineTo(mid.x + Math.cos(a) * a1, mid.y + Math.sin(a) * a1);
        c.stroke();
      }
    }

    // Trozos sueltos: giran, se estiran con la velocidad y encogen al irse
    pieces = pieces.filter((p) => t - p.at < p.life);
    for (const p of pieces) {
      const drag = Math.exp(-1.7 * dt);
      p.vx *= drag;
      p.vy = p.vy * drag + 900 * dt * (p.life > 0.6 ? 1 : 0);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.turn += p.spin * dt;
      const u = (t - p.at) / p.life;
      const z = p.size * Math.min(1, spring((t - p.at) * 2) || 0.2) * (u > 0.65 ? 1 - ((u - 0.65) / 0.35) ** 2 : 1);
      const fast = Math.min(0.5, Math.hypot(p.vx, p.vy) / 2200);
      c.fillStyle = p.color;
      c.beginPath();
      path(c, p.form, p.form, 0, p.x, p.y, z * (1 + fast), z / (1 + fast), p.turn, 30);
      c.fill();
    }
    id = requestAnimationFrame(draw);
  };
  id = requestAnimationFrame(draw);

  const foot = () => {
    const b = box.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.bottom - 8 };
  };
  return {
    land: () => {
      rings.push({ ...foot(), at: now(), color: tones[0], size: unit * 0.55 });
      throwPieces(foot(), 12, unit * 1.1, unit * 0.7, tones, unit * 0.035);
    },
    shake: () => {
      shaking = now();
    },
    hit: () => {
      hits = [...hits, now()];
      rings.push({ ...mid, at: now(), color: tones[hits.length % tones.length], size: unit * (0.7 + hits.length * 0.15) });
      throwPieces(foot(), 6 + hits.length * 3, unit * 1.2, unit * 0.9, tones, unit * 0.03);
    },
    burst: () => {
      boom = now();
      discs = [...discs, ...["#fffdf6", "#f7d150", "#cf5a2a", NIGHT].map((color, i) => ({ ...mid, at: boom + i * 0.075, color }))];
      rings.push({ ...mid, at: boom + 0.2, color: "#5db8ea", size: unit * 1.3 }, { ...mid, at: boom + 0.34, color: "#f7d150", size: unit });
      throwPieces(mid, 54, unit * 3.4, unit * 1.5, COLORS, unit * 0.055);
    },
    /** Segundo estallido, para el pase: todo el fondo cambia de color. */
    slam: () => {
      const t = now();
      discs = [...discs, ...["#fffdf6", "#f7d150", "#cf5a2a", "#2853b0"].map((color, i) => ({ ...mid, at: t + i * 0.08, color }))];
      for (let i = 0; i < 4; i++) rings.push({ ...mid, at: t + i * 0.13, color: COLORS[i % 4], size: unit * (1.5 - i * 0.12) });
      throwPieces(mid, 60, unit * 3.8, unit * 1.6, COLORS.slice(0, 4), unit * 0.06);
    },
    stop: () => cancelAnimationFrame(id),
  };
}

let wiping = false;
export type Wipe = "gota" | "barras" | "ola";

/**
 * Cambio de pantalla: tres colores tapan todo, se llama a «change» con la pantalla tapada, y se destapa.
 * gota: una mancha crece desde «at» y se abre un agujero en forma de estrella. barras: suben en escalera. ola: sube líquida.
 */
export function wipe(kind: Wipe, change: () => void, colors = ["#5db8ea", "#f7d150", "#cf5a2a"], at: Point = { x: innerWidth / 2, y: innerHeight / 2 }) {
  if (wiping || calm()) return change();
  const cv = document.createElement("canvas");
  const c = fit(cv);
  if (!c) return change();
  wiping = true;
  cv.setAttribute("aria-hidden", "true");
  // Mientras tapa, también para los toques: así no se pulsa dos veces
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:70";
  document.body.appendChild(cv);
  const W = innerWidth;
  const H = innerHeight;
  const far = Math.hypot(W, H);
  const IN = 0.42;
  const GAP = 0.07;
  const HOLD = IN + GAP * 2;
  const OUT = 0.6;
  const t0 = performance.now();
  // Con temporizadores y no con fotogramas: el cambio llega siempre, aunque la pestaña esté detrás
  setTimeout(change, HOLD * 1000 + 20);
  setTimeout(
    () => {
      wiping = false;
      cv.remove();
    },
    (HOLD + OUT + GAP * 2 + 0.08) * 1000,
  );
  const draw = () => {
    if (!cv.isConnected) return;
    const t = (performance.now() - t0) / 1000;
    const leaving = t > HOLD + 0.05;
    c.clearRect(0, 0, W, H);
    colors.forEach((color, i) => {
      const u = clamp((t - i * GAP) / IN);
      // Al destapar, el último color es el primero que se va: se ven los tres en el borde
      const v = clamp((t - HOLD - 0.05 - (2 - i) * GAP) / OUT);
      if (u <= 0 || v >= 1) return;
      c.fillStyle = color;
      c.beginPath();
      if (kind === "gota") {
        if (leaving) {
          const r = far * 1.35 * v ** 2.2;
          c.rect(0, 0, W, H);
          path(c, star, star, 0, W / 2, H / 2, r, r, (1 - v) * -1.2, 80);
        } else {
          const r = far * 1.25 * inOut(u * 0.5 + 0.02) * 2;
          path(c, flower, circle, u, at.x, at.y, r, r, u, 80);
        }
      } else if (kind === "barras") {
        const N = W < 700 ? 5 : 9;
        for (let b = 0; b < N; b++) {
          const late = b * 0.055;
          const a = inOut((u - late) / (1 - N * 0.055 + 0.055));
          const z = inOut((v - late) / (1 - N * 0.055 + 0.055));
          c.rect((b * W) / N - 1, H * (1 - a), W / N + 2, H * (a - z) + 1);
        }
      } else {
        const edge = (base: number, amp: number, x: number) => base + Math.sin((x / W) * TAU * 1.25 + t * 9 + i) * amp;
        const top = H * 1.2 - H * 1.4 * inOut(u);
        const low = H * 1.2 - H * 1.4 * inOut(v);
        c.moveTo(0, edge(top, H * 0.07, 0));
        for (let x = 0; x <= 24; x++) c.lineTo((x * W) / 24, edge(top, H * 0.07, (x * W) / 24));
        for (let x = 24; x >= 0; x--) c.lineTo((x * W) / 24, v > 0 ? edge(low, H * 0.07, (x * W) / 24) : H + 2);
        c.closePath();
      }
      c.fill("evenodd");
    });
    requestAnimationFrame(draw);
  };
  draw();
}
