// Genera public/entrada-portadas.webp: la pared de portadas de los cursos que se ve detrás de la entrada
// (portada, login, pago). Una sola imagen ligera en vez de 40 portadas sueltas: carga rápido.
// Uso: node scripts/entrada-portadas.mjs   (lee los cursos publicados de DATABASE_URL en .env.local)
// No usa portadas con fotos de personas reales ni las de números (0–5): ver SIN.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(path.join(ROOT, "package.json"));
const sharp = require("sharp");
const { default: postgres } = await import("postgres");
const SIN = /\/(0[1-6]|31)\.webp$/; // 01–06: portadas con números · 31: foto de Pau

const envFile = path.join(ROOT, ".env.local");
const env = fs.existsSync(envFile)
  ? Object.fromEntries(
      fs.readFileSync(envFile, "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#"))
        .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
    )
  : {};
const sql = postgres(process.env.DATABASE_URL || env.DATABASE_URL, { max: 1, prepare: false });
const rows = await sql`SELECT cover FROM courses WHERE published = 1 AND cover IS NOT NULL ORDER BY position`;
await sql.end();

let files = rows.map((r) => r.cover).filter((c) => c.startsWith("/") && !SIN.test(c)).map((c) => path.join(ROOT, "public", c)).filter((f) => fs.existsSync(f));
// Mezcla siempre igual (para que la imagen no cambie si no cambian los cursos)
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
files = files.map((f) => [rnd(), f]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

const W = 420, H = 236, G = 18, COLS = 8, ROWS = 9;
const BG = { r: 7, g: 10, b: 23, alpha: 1 };
const mask = Buffer.from(`<svg width="${W}" height="${H}"><rect width="${W}" height="${H}" rx="18" ry="18"/></svg>`);
const tiles = [];
let i = 0;
for (let r = 0; r < ROWS; r++)
  for (let c = 0; c < COLS; c++) {
    const img = await sharp(files[i++ % files.length]).resize(W, H, { fit: "cover" }).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
    tiles.push({ input: img, left: c * (W + G) + (r % 2 ? Math.round((W + G) / 2) : 0) - Math.round((W + G) / 4), top: r * (H + G) });
  }
const wall = await sharp({ create: { width: COLS * (W + G), height: ROWS * (H + G), channels: 4, background: BG } }).composite(tiles).png().toBuffer();
const rot = await sharp(wall).rotate(-9, { background: BG }).png().toBuffer();
const m = await sharp(rot).metadata();
const out = path.join(ROOT, "public", "entrada-portadas.webp");
await sharp(rot)
  .extract({ left: Math.round((m.width - 2400) / 2), top: Math.round((m.height - 1500) / 2), width: 2400, height: 1500 })
  .resize(2000, 1250)
  .blur(2.4)
  .webp({ quality: 62 })
  .toFile(out);
console.log(`${files.length} portadas → public/entrada-portadas.webp (${Math.round(fs.statSync(out).size / 1024)} KB)`);
