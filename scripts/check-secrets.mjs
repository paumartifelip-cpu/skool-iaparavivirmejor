// Revisa que en lo que se va a subir a GitHub no haya contraseñas, claves ni bases de datos.
// Uso: npm run secrets   (también va dentro de npm run check)
import { execSync } from "node:child_process";
import fs from "node:fs";

const files = execSync("git ls-files --cached --others --exclude-standard", { encoding: "utf8" }).split("\n").filter(Boolean);
const BAD_NAMES = [/(^|\/)\.env(?!\.example$)/, /\.(db|sqlite3?|db-wal|db-shm|pem|key|p12)$/i, /^storage\//, /id_rsa/];
const PATTERNS = [
  [/sk-(ant-|proj-)?[A-Za-z0-9_-]{20,}/, "clave de API (sk-…)"],
  [/AKIA[0-9A-Z]{16}/, "clave de AWS"],
  [/ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/, "token de GitHub"],
  [/xox[baprs]-[A-Za-z0-9-]{10,}/, "token de Slack"],
  [/-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/, "clave privada"],
  [/eyJ[A-Za-z0-9_-]{30,}\.eyJ[A-Za-z0-9_-]{30,}/, "token JWT"],
  [/(sk|rk)_live_[A-Za-z0-9]{20,}/, "clave de Stripe en vivo"],
  [/\b(password|passwd|secret|api_?key)\s*[:=]\s*["'][^"'\s]{8,}["']/i, "contraseña escrita en el código"],
];
let bad = 0;
for (const f of files) {
  if (BAD_NAMES.some((r) => r.test(f))) {
    console.log(`✗ ${f}: este archivo no debe subirse`);
    bad++;
    continue;
  }
  if (!fs.existsSync(f) || fs.statSync(f).size > 2_000_000 || /\.(png|jpe?g|webp|gif|avif|mp4|ico|woff2?)$/i.test(f)) continue;
  const text = fs.readFileSync(f, "utf8");
  for (const [re, what] of PATTERNS) {
    if (re.test(text)) {
      console.log(`✗ ${f}: parece contener ${what}`);
      bad++;
    }
  }
}
console.log(bad ? `\n❌ ${bad} problema(s): no subas esto a GitHub` : `✅ Sin secretos en ${files.length} archivos`);
process.exit(bad ? 1 : 0);
