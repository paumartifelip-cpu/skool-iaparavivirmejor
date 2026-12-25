import { circle, COLORS, inOut, out, path, spring, star, type Point } from "./motion";

const TAU = Math.PI * 2;
/** Cuándo sale el bombo, cuándo se para y cae la bola, y cuándo la bola llena la pantalla, en segundos. */
export const SPINS = 4.4;
export const DROPS = 8.7;
const FLIES = 9.5;
const BALLS = Array.from({ length: 18 }, (_, i) => ({ n: 11 + ((i * 37) % 88), a: i * 2.4, k: 0.7 + (i % 5) * 0.16 }));

function ball(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, turn: number, text = "") {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
  c.lineWidth = r * 0.12;
  c.strokeStyle = "#14161f";
  c.stroke();
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  if (text) {
    c.fillStyle = "#14161f";
    c.font = `900 ${r * 1.05}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, 0, r * 0.06);
  } else {
    c.fillStyle = "#cf5a2a";
    c.beginPath();
    path(c, star, star, 0, 0, 0, r * 0.6, r * 0.6, 0, 40);
    c.fill();
  }
  c.restore();
}

/** El bombo del Gordo (la gala del descuento): sale, gira cada vez más deprisa, se para, cae una bola y viene hacia la cámara. full: lo que mide la bola al llegar (ga-ball, en arbol.css). */
export function bombo(c: CanvasRenderingContext2D, t: number, opens: number, mid: Point, W: number, H: number) {
  const g = spring(t - SPINS);
  if (g <= 0) return;
  const R = Math.min(W * 0.34, H * 0.21) * g;
  const full = Math.min(W * 0.8, H * 0.5, 440) / 2;
  const u = Math.max(0, Math.min(1, (t - SPINS - 0.4) / (DROPS - SPINS - 0.4)));
  const turn = 34 * (u < 0.7 ? (u / 0.7) ** 2 * 0.62 : 0.62 + 0.38 * out((u - 0.7) / 0.3));
  const loose = Math.min(1, u * 6) * Math.min(1, (1 - u) * 7);
  const gone = 1 - inOut((t - FLIES - 0.25) / 0.45);
  const shake = loose * Math.sin(t * 46) * R * 0.018;

  if (gone > 0) {
    c.save();
    c.translate(mid.x + shake, mid.y);
    c.scale(gone, gone);
    // Las patas
    c.strokeStyle = "#cf5a2a";
    c.lineWidth = R * 0.13;
    c.lineCap = "round";
    c.beginPath();
    for (const s of [-1, 1]) {
      c.moveTo(s * R * 1.12, 0);
      c.lineTo(s * R * 0.86, R * 1.42);
    }
    c.moveTo(-R * 1.05, R * 1.42);
    c.lineTo(R * 1.05, R * 1.42);
    c.stroke();
    c.fillStyle = "#2853b0";
    c.beginPath();
    c.arc(0, 0, R, 0, TAU);
    c.fill();
    // Las bolas saltan dentro; al pararse, caen al fondo
    c.save();
    c.beginPath();
    c.arc(0, 0, R * 0.98, 0, TAU);
    c.clip();
    BALLS.forEach((b, i) => {
      const a = b.a + turn * b.k;
      const d = R * 0.78 * (0.3 + 0.7 * Math.abs(Math.sin(i * 1.7 + turn * 0.43)));
      const row = Math.floor(i / 6);
      const rx = ((i % 6) - 2.5 + (row % 2) * 0.4) * R * 0.25;
      const ry = Math.min(R * (0.72 - row * 0.24), Math.sqrt(Math.max(0, (R * 0.84) ** 2 - rx * rx)));
      ball(c, rx + (Math.cos(a) * d - rx) * loose, ry + (Math.sin(a) * d - ry) * loose, R * 0.14, ["#fffdf6", "#f7d150", "#5db8ea"][i % 3], a * loose, String(b.n));
    });
    c.restore();
    // La jaula dorada, que gira
    c.strokeStyle = "#f7d150";
    c.lineWidth = R * 0.035;
    for (let k = 0; k < 5; k++) {
      c.beginPath();
      c.ellipse(0, 0, Math.max(0.5, R * Math.abs(Math.cos(turn * 0.5 + (k / 5) * Math.PI))), R, 0, 0, TAU);
      c.stroke();
    }
    c.lineWidth = R * 0.09;
    c.beginPath();
    c.arc(0, 0, R, 0, TAU);
    c.moveTo(-R, 0);
    c.lineTo(R, 0);
    c.stroke();
    c.fillStyle = "#f7d150";
    for (const s of [-1, 1]) {
      c.beginPath();
      c.arc(s * R * 1.12, 0, R * 0.15, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  // La bola buena: cae, bota y viene hacia la cámara
  if (t > DROPS) {
    const s = t - DROPS;
    const fly = inOut((t - FLIES) / (opens - FLIES));
    const y = mid.y + R * (1 + 0.3 * spring(s * 0.9));
    const r = Math.min(1, s * 7) * R * 0.2;
    const glow = c.createRadialGradient(mid.x, y, 0, mid.x, y, R);
    glow.addColorStop(0, "rgba(255,214,110,.7)");
    glow.addColorStop(1, "rgba(255,214,110,0)");
    c.fillStyle = glow;
    c.fillRect(0, 0, W, H);
    ball(c, mid.x, y + (mid.y - y) * fly, r + (full - r) * fly, "#fffdf6", s * 5 * (1 - fly));
  }
}

/** Lluvia de monedas de oro; s: segundos desde que empezó, y deja de caer a los «lasts». */
export function coins(c: CanvasRenderingContext2D, s: number, lasts: number, W: number, H: number) {
  const n = Math.min(70, Math.round(W / 9) + 14);
  const z = Math.max(13, Math.min(W, H) * 0.036);
  for (let i = 0; i < n; i++) {
    const speed = 0.42 + ((i * 29) % 17) / 40;
    const p = s * speed - ((i * 61) % n) / n;
    if (p < 0 || Math.floor(p) / speed > lasts - 1.6) continue;
    const x = (((i * 97) % n) / n) * W + Math.sin(s * 2 + i) * z;
    const y = (p % 1) * (H + z * 4) - z * 2;
    const flat = Math.cos(s * (4 + (i % 4)) + i);
    const r = z * (0.75 + (i % 3) * 0.25);
    c.fillStyle = "#a87a14";
    c.beginPath();
    c.ellipse(x, y + r * 0.13, Math.max(r * 0.16, r * Math.abs(flat)), r, 0, 0, TAU);
    c.fill();
    c.fillStyle = COLORS[0];
    c.beginPath();
    c.ellipse(x, y, Math.max(r * 0.14, r * Math.abs(flat)), r, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#fff4c9";
    c.beginPath();
    path(c, circle, star, 1, x, y, r * 0.55 * Math.abs(flat), r * 0.55, 0, 30);
    c.fill();
  }
}
