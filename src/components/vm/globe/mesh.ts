/** Los países ya partidos en triángulos (scripts/build-world-mesh.mjs), listos para la tarjeta gráfica. */
const RAD = Math.PI / 180;

/** Trozo de la malla de un país: dónde empieza y cuánto ocupa en cada lista. */
export type Part = {
  /** Posición en world-data.json */
  i: number;
  tri0: number;
  tris: number;
  seg0: number;
  segs: number;
  /** Centro en la bola y lo lejos que llega (para no pintar lo que no se ve) */
  center: [number, number, number];
  reach: number;
  /** Contornos en grados: para saber qué país se toca */
  rings: Float32Array[];
};
export type Mesh = {
  parts: Part[];
  /** x, y, z, país */
  points: Float32Array;
  index: Uint32Array;
  /** Contornos: x, y, z, país, recorrido. Cada contorno empieza con recorrido 0 */
  lines: Float32Array;
};
export type Level = "sd" | "md" | "hd";

export const LINE = 5;

export function parseMesh(buf: ArrayBuffer): Mesh {
  const u = new Uint16Array(buf);
  const s = new Int16Array(buf);
  const n = u[0];
  // Primera vuelta: medir
  let nPts = 0;
  let nTri = 0;
  let nLine = 0;
  for (let k = 0, o = 1; k < n; k++) {
    const [rings, pts, tris] = [u[o + 1], u[o + 2], u[o + 3]];
    o += 4;
    for (let r = 0; r < rings; r++) nLine += u[o + r] + 1;
    o += rings + pts * 2 + tris * 3;
    nPts += pts;
    nTri += tris;
  }
  const points = new Float32Array(nPts * 4);
  const index = new Uint32Array(nTri * 3);
  const lines = new Float32Array(nLine * LINE);
  const parts: Part[] = [];
  let p = 0;
  let t = 0;
  let l = 0;
  for (let k = 0, o = 1; k < n; k++) {
    const [i, nr, pts, tris] = [u[o], u[o + 1], u[o + 2], u[o + 3]];
    o += 4;
    const lens = u.subarray(o, o + nr);
    o += nr;
    const base = p;
    const c: [number, number, number] = [0, 0, 0];
    for (let q = 0; q < pts; q++, p++) {
      const lon = (s[o + q * 2] / 100) * RAD;
      const lat = (s[o + q * 2 + 1] / 100) * RAD;
      const cp = Math.cos(lat);
      const a = p * 4;
      c[0] += points[a] = cp * Math.cos(lon);
      c[1] += points[a + 1] = cp * Math.sin(lon);
      c[2] += points[a + 2] = Math.sin(lat);
      points[a + 3] = i;
    }
    const len = Math.hypot(c[0], c[1], c[2]) || 1;
    c[0] /= len;
    c[1] /= len;
    c[2] /= len;
    let reach = 0;
    for (let q = base; q < p; q++) reach = Math.max(reach, Math.hypot(points[q * 4] - c[0], points[q * 4 + 1] - c[1], points[q * 4 + 2] - c[2]));
    const seg0 = l;
    const rings: Float32Array[] = [];
    let at = 0;
    for (const size of lens) {
      const ring = new Float32Array(size * 2);
      for (let q = 0; q < size * 2; q++) ring[q] = s[o + at * 2 + q] / 100;
      rings.push(ring);
      let run = 0;
      for (let q = 0; q <= size; q++, l++) {
        const a = (base + at + (q % size)) * 4;
        const b = l * LINE;
        if (q) run += Math.max(1e-6, Math.hypot(points[a] - lines[b - LINE], points[a + 1] - lines[b - LINE + 1], points[a + 2] - lines[b - LINE + 2]));
        lines[b] = points[a];
        lines[b + 1] = points[a + 1];
        lines[b + 2] = points[a + 2];
        lines[b + 3] = i;
        lines[b + 4] = run;
      }
      at += size;
    }
    o += pts * 2;
    const tri0 = t;
    for (let q = 0; q < tris * 3; q++) index[t++] = base + u[o + q];
    o += tris * 3;
    parts.push({ i, tri0, tris: tris * 3, seg0, segs: l - seg0 - 1, center: c, reach, rings });
  }
  return { parts, points, index, lines };
}

const loading = new Map<Level, Promise<Mesh | null>>();
export function loadMesh(level: Level) {
  let job = loading.get(level);
  if (!job) {
    job = fetch(`/world-${level}.v1.bin`)
      .then(async (r) => (r.ok ? parseMesh(await r.arrayBuffer()) : null))
      .catch(() => null)
      .then((m) => {
        if (!m) loading.delete(level); // sin internet: se vuelve a intentar la próxima vez
        return m;
      });
    loading.set(level, job);
  }
  return job;
}

/** ¿Está el punto (en grados) dentro del país? */
export function inside(part: Part, lon: number, lat: number) {
  let hit = false;
  for (const r of part.rings) {
    for (const x of [lon, lon - 360, lon + 360]) {
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        if (r[i + 1] > lat !== r[j + 1] > lat && x < ((r[j] - r[i]) * (lat - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) hit = !hit;
      }
    }
  }
  return hit;
}
