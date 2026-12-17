// Pared de portadas de la entrada clara (propuesta A, Pau 17-12-2026): 12 portadas en una sola imagen ligera.
// Uso: node scripts/entrada-claro.mjs  → public/entrada-claro.webp
import sharp from "sharp";
const COV = ["chatgpt-basico", "monetiza-y-vive-libre", "gemini-basico", "la-banana-de-mi-hermana", "claude-basico", "kling-kong", "sal-a-vender", "tu-dinero-lo-primero", "pulsa-y-descansa-3", "estilo-que-enamora-3", "no-toco-ni-el-timbre", "torero"];
const W = 360, H = 203, G = 20, COLS = 3, ROWS = 4;
const mask = Buffer.from(`<svg width="${W}" height="${H}"><rect width="${W}" height="${H}" rx="26" ry="26"/></svg>`);
const tiles = await Promise.all(COV.map((c) => sharp(`public/seed/covers/${c}.webp`).resize(W, H).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer()));
await sharp({ create: { width: COLS * W + (COLS - 1) * G, height: ROWS * H + (ROWS - 1) * G, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(tiles.map((input, i) => ({ input, left: (i % COLS) * (W + G), top: Math.floor(i / COLS) * (H + G) })))
  .webp({ quality: 74, alphaQuality: 80 })
  .toFile("public/entrada-claro.webp");
console.log("public/entrada-claro.webp");
