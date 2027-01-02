/** Un país de public/paises.v1.json (fronteras de Natural Earth, de dominio público): nombre en español y polígonos [lng, lat]. */
export type Pais = { n: string; g: [number, number][][][] };

const inside = ([x, y]: [number, number], ring: [number, number][]) => {
  let on = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [ring[i], ring[j]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on;
  }
  return on;
};

/** En qué país cae un punto. En la costa puede quedar un pelo dentro del mar: entonces, el país más cercano. */
export function paisDe(paises: Pais[], lat: number, lng: number): string {
  const p: [number, number] = [((((lng + 180) % 360) + 360) % 360) - 180, lat];
  for (const c of paises) for (const poly of c.g) if (inside(p, poly[0]) && !poly.slice(1).some((hole) => inside(p, hole))) return c.n;
  let best = "";
  let min = Infinity;
  const k = Math.cos((lat * Math.PI) / 180);
  for (const c of paises) for (const poly of c.g) for (const [x, y] of poly[0]) {
    const d = ((x - p[0]) * k) ** 2 + (y - lat) ** 2;
    if (d < min) [min, best] = [d, c.n];
  }
  return best;
}
