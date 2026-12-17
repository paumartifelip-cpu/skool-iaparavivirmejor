/** Desde dónde se mira el globo. Las medidas van en «unidades» de dibujo; `s` las pasa a puntos de pantalla. */
export type View = { lam: number; phi: number; z: number };
export const BASE_R = 296;
export const MAX_Z = 14;
const RAD = Math.PI / 180;

export const clampView = (n: View): View => ({
  lam: ((((n.lam + 180) % 360) + 360) % 360) - 180,
  phi: Math.max(-75, Math.min(75, n.phi)),
  z: Math.max(0.6, Math.min(MAX_Z, n.z)),
});

export type Camera = {
  view: View;
  /** Centro y radio de la bola, en puntos del lienzo */
  cx: number;
  cy: number;
  R: number;
  /** Puntos del lienzo por unidad */
  s: number;
  w: number;
  h: number;
  /** Giro, por filas: a la derecha, hacia arriba y hacia quien mira */
  m: number[];
};

export function camera(view: View, w: number, h: number, up: number): Camera {
  // El globo llena el lado más corto; en el móvil (caja alta), todo el ancho aunque el borde se corte un poco
  const s = w / h >= 1 ? h / 640 : w / (640 * 0.86);
  const [sl, cl, sp, cp] = [Math.sin(view.lam * RAD), Math.cos(view.lam * RAD), Math.sin(view.phi * RAD), Math.cos(view.phi * RAD)];
  return { view, cx: w / 2, cy: h / 2 - up * h * 0.2, R: BASE_R * view.z * s, s, w, h, m: [-sl, cl, 0, -sp * cl, -sp * sl, cp, cp * cl, cp * sl, sp] };
}

export function project(c: Camera, p: readonly number[]): [number, number, number] {
  const m = c.m;
  return [c.cx + (m[0] * p[0] + m[1] * p[1] + m[2] * p[2]) * c.R, c.cy - (m[3] * p[0] + m[4] * p[1] + m[5] * p[2]) * c.R, m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
}

/** De un punto del lienzo a longitud y latitud. null si cae fuera de la bola. */
export function unproject(c: Camera, x: number, y: number): [number, number] | null {
  const a = (x - c.cx) / c.R;
  const b = -(y - c.cy) / c.R;
  const d = 1 - a * a - b * b;
  if (d < 0) return null;
  const z = Math.sqrt(d);
  const m = c.m;
  const [px, py, pz] = [0, 1, 2].map((i) => m[i] * a + m[3 + i] * b + m[6 + i] * z);
  return [Math.atan2(py, px) / RAD, Math.asin(Math.max(-1, Math.min(1, pz))) / RAD];
}

export function unit([lon, lat]: readonly number[]): [number, number, number] {
  const k = Math.cos(lat * RAD);
  return [k * Math.cos(lon * RAD), k * Math.sin(lon * RAD), Math.sin(lat * RAD)];
}
