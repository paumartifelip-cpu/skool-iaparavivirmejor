import { project, type Camera } from "./camera";
import { css, FREE, FREE_EDGE, shade, type RGB } from "./paint";

/** Lo que va encima del globo: candados, islas, chinchetas y el nombre del país. */
export type Mark = { i: number; p: [number, number, number]; name: string; tier: number; dot: boolean; owner: RGB | null; progress: boolean };

const PIN = "M0 0 C-3 -7 -12 -13 -12 -23 A12 12 0 1 1 12 -23 C12 -13 3 -7 0 0Z";
let shape: Path2D | null = null;
let lock: HTMLCanvasElement | null = null;
/** El candado se dibuja una vez y luego solo se copia. */
function lockStamp() {
  if (lock) return lock;
  lock = document.createElement("canvas");
  lock.width = lock.height = 96;
  const g = lock.getContext("2d")!;
  g.scale(4, 4);
  g.translate(12, 12);
  g.beginPath();
  g.arc(0, 0, 10, 0, 7);
  g.fillStyle = "rgba(255,255,255,.92)";
  g.fill();
  g.strokeStyle = css(FREE_EDGE);
  g.lineWidth = 1.2;
  g.stroke();
  // Candado dibujado (sin emoji): el arco de arriba y el cuerpo
  g.beginPath();
  g.arc(0, -1.2, 2.6, Math.PI, 0);
  g.strokeStyle = "#1f2937";
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = "#1f2937";
  g.beginPath();
  g.roundRect(-4, -1, 8, 6.2, 1.2);
  g.fill();
  return lock;
}
function pin(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string | null, age: number) {
  shape ??= new Path2D(PIN);
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.beginPath();
  g.ellipse(0, 0, 6, 2.2, 0, 0, 7);
  g.fillStyle = "rgba(0,0,0,.35)";
  g.fill();
  // Cae con un rebote
  const k = Math.min(1, age / 600);
  g.globalAlpha = Math.min(1, k * 2);
  g.translate(0, k < 0.6 ? -60 + 64 * (1 - Math.pow(1 - k / 0.6, 3)) : k < 0.8 ? 4 - 35 * (k - 0.6) : -3 + 15 * (k - 0.8));
  if (color) g.fillStyle = color;
  else {
    const f = g.createLinearGradient(-12, -35, 12, 0);
    f.addColorStop(0, "#ff7a93");
    f.addColorStop(1, "#e0244d");
    g.fillStyle = f;
  }
  g.fill(shape);
  g.strokeStyle = "rgba(0,0,0,.15)";
  g.lineWidth = 0.8;
  g.stroke(shape);
  g.beginPath();
  g.arc(0, -23, 4.6, 0, 7);
  g.fillStyle = "#fff";
  g.fill();
  g.restore();
}

export function drawOverlay(
  g: CanvasRenderingContext2D,
  cam: Camera,
  marks: Mark[],
  o: { selected: number; hover: number; selectedAt: number; now: number; teamColor: string | null; still: boolean },
) {
  const { s, R, cx, cy } = cam;
  const z = cam.view.z;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cam.w, cam.h);
  let sel: [number, number] | null = null;
  let hov: [number, number, string] | null = null;
  const pins: [number, number][] = [];
  for (const m of marks) {
    const [x, y, depth] = project(cam, m.p);
    if (depth < 0 || x < -60 || y < -60 || x > cam.w + 60 || y > cam.h + 80 * s) continue;
    const on = m.i === o.selected;
    if (on) sel = [x, y];
    else if (m.i === o.hover) hov = [x, y, m.name];
    if (m.dot) {
      g.beginPath();
      g.arc(x, y, (on ? 6 : m.i === o.hover ? 5 : 3.4) * s, 0, 7);
      g.fillStyle = css(m.owner ?? FREE);
      g.fill();
      g.strokeStyle = on ? "#fff" : css(m.owner ? shade(m.owner, 0.62) : FREE_EDGE);
      g.lineWidth = 1.4 * s;
      g.stroke();
    }
    if (on || m.owner) continue;
    if (z >= 0.9 && m.tier >= (z >= 1.8 ? 4 : 5) && Math.hypot(x - cx, y - cy) < R * 0.8) g.drawImage(lockStamp(), x - 12 * s, y - 12 * s, 24 * s, 24 * s);
    if (m.progress && o.teamColor) pins.push([x, y]);
  }
  for (const [x, y] of pins) pin(g, x, y, 0.65 * s, o.teamColor, 1e4);
  if (sel) {
    const k = o.still ? 0.3 : ((o.now - o.selectedAt) % 1400) / 1400;
    g.beginPath();
    g.arc(sel[0], sel[1], (8 + 22 * (1 - Math.pow(1 - k, 2))) * s, 0, 7);
    g.strokeStyle = `rgba(255,255,255,${1 - k})`;
    g.lineWidth = 2 * s;
    g.stroke();
    pin(g, sel[0], sel[1], 1.15 * s, null, o.still ? 1e4 : o.now - o.selectedAt);
  }
  if (hov) {
    const [x, y, name] = hov;
    g.beginPath();
    g.roundRect(x - 80 * s, y - 46 * s, 160 * s, 30 * s, 15 * s);
    g.fillStyle = "rgba(255,255,255,.95)";
    g.fill();
    g.font = `600 ${15 * s}px ${getComputedStyle(g.canvas).fontFamily}`;
    g.textAlign = "center";
    g.fillStyle = "#0b1630";
    g.fillText(name.length > 18 ? name.slice(0, 17) + "…" : name, x, y - 26 * s);
  }
}
