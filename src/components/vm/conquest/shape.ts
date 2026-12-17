import type { Country } from "@/lib/game/world-rules";

/**
 * La silueta de un país (de los contornos del globo) dibujada en un cuadro de `box` × `box`.
 * Se queda con la parte principal: sin islas ni territorios lejanos (Alaska, la Guayana francesa…).
 * Devuelve null si el país no tiene contorno (los muy pequeños): entonces se pinta un pin grande.
 */
export function countryShape(c: Country, box = 200, pad = 10): { d: string; pin: [number, number] } | null {
  const polys = c.g.filter((g) => g.length >= 6);
  if (!polys.length) return null;
  const lon0 = c.ll[0];
  // Longitudes relativas al centro del país (así Rusia o Fiyi no se parten por la línea del cambio de fecha)
  const rel = (lon: number) => ((((lon - lon0) % 360) + 540) % 360) - 180;
  const boxes = polys.map((g) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < g.length; i += 2) {
      const x = rel(g[i]);
      const y = g[i + 1];
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { g, x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, diag: Math.hypot(x1 - x0, y1 - y0) };
  });
  const main = boxes.reduce((a, b) => (b.g.length > a.g.length ? b : a));
  // Contorno con muy pocos puntos (Jamaica, Trinidad…): parece un polígono cualquiera; mejor el pin
  if (main.g.length < 24) return null;
  const keep = boxes.filter((b) => b === main || Math.hypot(b.cx - main.cx, b.cy - main.cy) < main.diag * 0.8 + 4);
  const k = Math.cos((main.cy * Math.PI) / 180);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const b of keep) {
    x0 = Math.min(x0, b.x0 * k); x1 = Math.max(x1, b.x1 * k); y0 = Math.min(y0, -b.y1); y1 = Math.max(y1, -b.y0);
  }
  const s = (box - pad * 2) / Math.max(x1 - x0, y1 - y0, 0.5);
  const ox = pad + (box - pad * 2 - (x1 - x0) * s) / 2;
  const oy = pad + (box - pad * 2 - (y1 - y0) * s) / 2;
  const P = (lon: number, lat: number): [number, number] => [ox + (rel(lon) * k - x0) * s, oy + (-lat - y0) * s];
  const d = keep
    .map(({ g }) => {
      let out = "";
      for (let i = 0; i < g.length; i += 2) {
        const [x, y] = P(g[i], g[i + 1]);
        out += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      return out + "Z";
    })
    .join("");
  // El pin, en el centro del país (si cae fuera de la silueta dibujada, en el centro del dibujo)
  let pin = P(c.ll[0], c.ll[1]);
  if (pin[0] < 0 || pin[0] > box || pin[1] < 0 || pin[1] > box) pin = [box / 2, box / 2];
  return { d, pin };
}
