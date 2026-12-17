/**
 * Recorta un personaje de su fondo (las imágenes de los personajes son 900×1200 sobre blanco o sobre un degradado)
 * y saca sus colores principales. Pensado para la animación de compra: así el personaje sale suelto
 * sobre el fondo oscuro (sin el rectángulo blanco) y el confeti es de sus colores.
 *
 * Función pura sobre los píxeles RGBA (se puede probar fuera del navegador).
 */
export type CutoutResult = { ok: boolean; colors: string[] };

/** Cuánto puede cambiar el color de un píxel al de al lado para seguir siendo fondo (suma de R, G y B). */
const STEP = 10;

/** ¿Fondo? Casi blanco y casi gris (la sombra suave de debajo de los pies también cuenta). */
const isBg = (r: number, g: number, b: number) => {
  const mn = Math.min(r, g, b);
  const mx = Math.max(r, g, b);
  return mn > 200 && mx - mn < 20;
};

/**
 * Pone transparente el fondo (blanco, o el degradado dorado, plateado o morado de los de Oro y Plata) unido a los
 * bordes: se rellena desde los bordes, así los blancos de dentro, como los ojos, se quedan. Suaviza el canto.
 * Cambia `px` en su sitio. Si el recorte no sale bien (queda casi nada o casi todo), devuelve ok = false.
 */
export function cutoutPixels(px: Uint8ClampedArray, w: number, h: number): CutoutResult {
  const n = w * h;
  const bg = new Uint8Array(n);
  const queue = new Int32Array(n);
  let qh = 0;
  let qt = 0;
  let border = 0;
  let borderBg = 0;
  // Bordes: todos son fondo (blanco, o el degradado dorado, plateado o morado de los de Oro y Plata)
  const seed = (i: number) => {
    border++;
    const o = i * 4;
    if (isBg(px[o], px[o + 1], px[o + 2])) borderBg++;
    if (!bg[i]) {
      bg[i] = 1;
      queue[qt++] = i;
    }
  };
  for (let x = 0; x < w; x++) {
    seed(x);
    seed((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    seed(y * w);
    seed(y * w + w - 1);
  }
  const white = borderBg / border > 0.7;

  while (qh < qt) {
    const i = queue[qh++];
    const x = i % w;
    const y = (i - x) / w;
    const p = i * 4;
    // Se pasa al vecino si es blanco (fondo blanco) o si se parece mucho a este (un degradado cambia poco a poco;
    // el pelo del personaje, en cambio, tiene mucho contraste en el canto)
    const visit = (j: number) => {
      if (bg[j]) return;
      const o = j * 4;
      const near = Math.abs(px[o] - px[p]) + Math.abs(px[o + 1] - px[p + 1]) + Math.abs(px[o + 2] - px[p + 2]) <= STEP;
      if (!near && !(white && isBg(px[o], px[o + 1], px[o + 2]))) return;
      bg[j] = 1;
      queue[qt++] = j;
    };
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (y > 0) visit(i - w);
    if (y < h - 1) visit(i + w);
  }

  // Abajo, el reflejo en el suelo deja «goterones» finos debajo de los pies: se quita todo lo que es más fino
  // que unos pocos píxeles (abrir = encoger y volver a crecer), solo en el tercio de abajo
  trimThin(bg, w, h, Math.floor(h * 0.68), Math.max(2, Math.round(w / 110)));

  // Solo se queda el trozo más grande (fuera reflejos del suelo y motas sueltas)
  const comp = new Int32Array(n);
  let best = 0;
  let bestSize = 0;
  let id = 0;
  for (let s0 = 0; s0 < n; s0++) {
    if (bg[s0] || comp[s0]) continue;
    id++;
    let size = 0;
    qh = 0;
    qt = 0;
    queue[qt++] = s0;
    comp[s0] = id;
    while (qh < qt) {
      const i = queue[qh++];
      size++;
      const x = i % w;
      const join = (j: number) => {
        if (bg[j] || comp[j]) return;
        comp[j] = id;
        queue[qt++] = j;
      };
      if (x > 0) join(i - 1);
      if (x < w - 1) join(i + 1);
      if (i >= w) join(i - w);
      if (i < n - w) join(i + w);
    }
    if (size > bestSize) {
      bestSize = size;
      best = id;
    }
  }
  for (let i = 0; i < n; i++) if (comp[i] !== best) bg[i] = 1;
  // Si queda casi nada o casi todo, el recorte no ha salido bien: mejor la imagen entera
  if (bestSize < n * 0.06 || bestSize > n * 0.8) return { ok: false, colors: [] };

  // Fondo fuera; en el canto (píxeles del personaje que tocan el fondo), medio transparentes según lo claros que son
  const buckets = new Array(12).fill(0).map(() => ({ n: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    if (bg[i]) {
      px[o + 3] = 0;
      continue;
    }
    const x = i % w;
    const edge = (x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (i >= w && bg[i - w]) || (i < n - w && bg[i + w]);
    const r = px[o];
    const g = px[o + 1];
    const b = px[o + 2];
    if (edge) {
      const dark = 255 - Math.min(r, g, b);
      px[o + 3] = Math.max(0, Math.min(255, Math.round((dark / 110) * 255)));
      continue;
    }
    // Colores: solo los vivos (ni grises ni casi negros)
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    if (mx < 70 || mx - mn < 45 || (i & 3)) continue;
    const d = mx - mn;
    let hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    if (hue < 0) hue += 6;
    const k = Math.min(11, Math.floor(hue * 2));
    const bk = buckets[k];
    bk.n++;
    bk.r += r;
    bk.g += g;
    bk.b += b;
  }

  const colors = buckets
    .filter((b) => b.n > 40)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3)
    .map((b) => glow(b.r / b.n, b.g / b.n, b.b / b.n));
  return { ok: true, colors };
}

/** Quita del personaje (pone como fondo) lo más fino que 2·r+1 píxeles, de la fila `y0` hacia abajo. */
function trimThin(bg: Uint8Array, w: number, h: number, y0: number, r: number) {
  const rows = h - y0;
  const fg = new Uint8Array(w * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) fg[y * w + x] = bg[(y + y0) * w + x] ? 0 : 1;
  // Encoger: solo queda lo que tiene personaje en todo el cuadrado de alrededor (por filas y luego por columnas)
  const pass = (src: Uint8Array, keep: number, horizontal: boolean) => {
    const out = new Uint8Array(src.length);
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < w; x++) {
        let all = 1;
        for (let k = -r; k <= r && all; k++) {
          const xx = horizontal ? x + k : x;
          const yy = horizontal ? y : y + k;
          // Fuera de la zona: arriba cuenta como personaje (no se encoge el borde de arriba de la zona)
          const v = xx < 0 || xx >= w || yy >= rows ? 0 : yy < 0 ? 1 : src[yy * w + xx];
          if (v !== keep) all = 0;
        }
        out[y * w + x] = all ? keep : keep ^ 1;
      }
    return out;
  };
  const eroded = pass(pass(fg, 1, true), 1, false);
  // Volver a crecer: personaje donde haya algo de lo encogido cerca
  const grown = pass(pass(eroded, 0, true), 0, false);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (fg[i] && !grown[i]) bg[(y + y0) * w + x] = 1;
    }
}

/** El mismo tono, pero luminoso (para que el confeti brille sobre el fondo oscuro). */
function glow(r: number, g: number, b: number) {
  r /= 255;
  g /= 255;
  b /= 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = Math.round(((h * 60) + 360) % 360);
  return `hsl(${h} 90% 64%)`;
}
