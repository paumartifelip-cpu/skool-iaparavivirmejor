// Hace versiones pequeñas (480 y 720 px de ancho) de las portadas de public/seed/covers, para que el móvil no baje la grande.
// Uso: node scripts/portadas-pequenas.mjs   (después de añadir o cambiar una portada; solo rehace las que han cambiado)
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const dir = path.join("public", "seed", "covers");
const list = path.join("src", "lib", "courses", "small-covers.json");
const old = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, "utf8")) : {};
const out = {};
let made = 0;
fs.mkdirSync(path.join(dir, "p"), { recursive: true });
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".webp")).sort()) {
  const file = path.join(dir, f);
  const name = f.slice(0, -5);
  const mark = createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 6);
  const { width } = await sharp(file).metadata();
  if (!width || width < 900) continue; // ya es pequeña
  const small = [480, 720].map((w) => [w, path.join(dir, "p", `${name}-${mark}-${w}.webp`)]);
  for (const [w, to] of small)
    if (!fs.existsSync(to)) {
      await sharp(file).resize({ width: w }).webp({ quality: 76, effort: 6 }).toFile(to);
      made++;
    }
  out[name] = mark;
}
// Las de portadas que ya no existen o han cambiado
for (const f of fs.readdirSync(path.join(dir, "p"))) {
  const m = f.match(/^(.+)-([0-9a-f]{6})-\d+\.webp$/);
  if (m && out[m[1]] !== m[2]) fs.rmSync(path.join(dir, "p", f));
}
fs.writeFileSync(list, JSON.stringify(out, null, 1) + "\n");
console.log(`${Object.keys(out).length} portadas · ${made} archivos nuevos · antes ${Object.keys(old).length}`);
