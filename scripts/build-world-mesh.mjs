// Prepara el globo del Juego para la tarjeta gráfica: parte cada país en triángulos y lo guarda en binario.
// Uso: node scripts/build-world-mesh.mjs  → public/world-{sd,md,hd}.v1.bin (si cambia la forma, subir el número de versión aquí y en src/components/vm/globe/mesh.ts)
import fs from "node:fs";
import earcut from "earcut";

const root = new URL("..", import.meta.url);
const world = JSON.parse(fs.readFileSync(new URL("src/lib/game/world-data.json", root)));
const hd = JSON.parse(fs.readFileSync(new URL("scripts/data/world-hd.json", root)));
const Q = 100; // centésimas de grado
const RAD = Math.PI / 180;
const vec = ([lon, lat]) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
const angle = (a, b) => {
  const [p, q] = [vec(a), vec(b)];
  return 2 * Math.asin(Math.min(1, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 2)) / RAD;
};
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** Contorno limpio: sin saltos de 180 a −180, sin puntos repetidos y cerrado por el polo si lo rodea. */
function ring(flat) {
  const pts = [];
  for (let i = 0; i < flat.length; i += 2) {
    let lon = flat[i];
    const prev = pts.at(-1);
    if (prev) while (lon - prev[0] > 180) lon -= 360;
    if (prev) while (lon - prev[0] < -180) lon += 360;
    if (!prev || Math.abs(prev[0] - lon) > 1e-6 || Math.abs(prev[1] - flat[i + 1]) > 1e-6) pts.push([lon, flat[i + 1]]);
  }
  const [a, z] = [pts[0], pts.at(-1)];
  if (Math.abs(a[0] - z[0]) > 180) {
    const pole = a[1] < 0 ? -90 : 90;
    pts.push([a[0] + Math.sign(z[0] - a[0]) * 360, a[1]], [a[0] + Math.sign(z[0] - a[0]) * 360, pole], [a[0], pole]);
  } else if (pts.length > 1 && angle(a, z) < 1e-6) pts.pop();
  const c = (Math.min(...pts.map((p) => p[0])) + Math.max(...pts.map((p) => p[0]))) / 2;
  const shift = Math.round(c / 360) * 360;
  return pts.map(([x, y]) => [x - shift, y]);
}
/** Menos puntos donde no se nota (Douglas-Peucker). */
function simplify(pts, tol) {
  if (!tol || pts.length < 8) return pts;
  const keep = new Uint8Array(pts.length);
  const far = pts.reduce((m, p, i) => (Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) > Math.hypot(pts[m][0] - pts[0][0], pts[m][1] - pts[0][1]) ? i : m), 0);
  const loop = [...pts, pts[0]];
  keep[0] = keep[far] = 1;
  const go = [[0, far], [far, pts.length]];
  while (go.length) {
    const [i, j] = go.pop();
    const [ax, ay] = loop[i];
    const kx = Math.cos(ay * RAD);
    const dx = (loop[j][0] - ax) * kx;
    const dy = loop[j][1] - ay;
    const L = dx * dx + dy * dy || 1e-12;
    let best = 0;
    let at = -1;
    for (let k = i + 1; k < j; k++) {
      const x = (loop[k][0] - ax) * kx;
      const y = loop[k][1] - ay;
      const t = Math.max(0, Math.min(1, (x * dx + y * dy) / L));
      const d = Math.hypot(x - t * dx, y - t * dy);
      if (d > best) [best, at] = [d, k];
    }
    if (best > tol) {
      keep[at] = 1;
      go.push([i, at], [at, j]);
    }
  }
  const out = pts.filter((_, i) => keep[i]);
  return out.length >= 3 ? out : pts;
}
/** Parte los lados largos, para que sigan la curva de la bola. */
function split(pts, max) {
  const out = [];
  const add = (a, b) => {
    if (angle(a, b) <= max) return out.push(a);
    const m = mid(a, b);
    add(a, m);
    add(m, b);
  };
  pts.forEach((p, i) => add(p, pts[(i + 1) % pts.length]));
  return out;
}
function country(rings) {
  const lens = rings.map((r) => r.length);
  const pts = [];
  const tris = [];
  for (const r of rings) {
    const base = pts.length;
    pts.push(...r);
    for (const i of earcut(r.flat())) tris.push(base + i);
  }
  const extra = [];
  const cache = new Map();
  const out = [];
  const at = (i) => (i < pts.length ? pts[i] : extra[i - pts.length]);
  const half = (i, j) => {
    const k = i < j ? `${i},${j}` : `${j},${i}`;
    if (!cache.has(k)) cache.set(k, pts.length + extra.push(mid(at(i), at(j))) - 1);
    return cache.get(k);
  };
  const go = (a, b, c, depth) => {
    const e = [[a, b, c], [b, c, a], [c, a, b]].map(([i, j, k]) => ({ i, j, k, d: angle(at(i), at(j)) })).sort((x, y) => y.d - x.d)[0];
    if (e.d <= 6 || depth > 14) return out.push(a, b, c);
    const m = half(e.i, e.j);
    go(e.i, m, e.k, depth + 1);
    go(m, e.j, e.k, depth + 1);
  };
  for (let i = 0; i < tris.length; i += 3) go(tris[i], tris[i + 1], tris[i + 2], 0);
  return { lens, pts: [...pts, ...extra], tris: out };
}
// Archivo: todo en enteros de 16 bits. [nº de países] y, por país: [posición en world-data, contornos, puntos, triángulos, largo de cada contorno…, lon, lat…, índices…]
function write(name, shape, tol) {
  const list = world.map((c, i) => ({ i, g: shape(c) })).filter((x) => x.g.length);
  const out = [list.length];
  let p = 0;
  let t = 0;
  for (const { i, g } of list) {
    const m = country(g.map((r) => split(simplify(ring(r), tol), 5)));
    if (m.pts.length > 65535 || m.tris.length / 3 > 65535) throw new Error("País demasiado grande: " + world[i].id);
    out.push(i, m.lens.length, m.pts.length, m.tris.length / 3, ...m.lens);
    for (const [x, y] of m.pts) out.push(Math.round(x * Q) & 0xffff, Math.round(y * Q) & 0xffff);
    for (const k of m.tris) out.push(k);
    p += m.pts.length;
    t += m.tris.length / 3;
  }
  const u = Uint16Array.from(out);
  fs.writeFileSync(new URL(`public/world-${name}.v1.bin`, root), new Uint8Array(u.buffer));
  console.log(name, list.length, "países", p, "puntos", t, "triángulos", Math.round(u.byteLength / 1024), "KB");
}
write("sd", (c) => c.g, 0);
write("md", (c) => hd[c.id] ?? c.g, 0.03);
write("hd", (c) => hd[c.id] ?? c.g, 0);
