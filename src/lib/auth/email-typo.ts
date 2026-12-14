/**
 * Errores típicos al escribir el email («gmial.com», «hotmal.es», «gmail.con»…). Devuelve el email corregido
 * para proponerlo con un toque, o null si parece bien. Solo sugiere: nunca cambia nada sin que la persona lo pulse.
 */
const DOMAINS = ["gmail.com", "hotmail.com", "hotmail.es", "outlook.com", "outlook.es", "yahoo.com", "yahoo.es", "icloud.com", "live.com", "msn.com", "me.com", "protonmail.com", "telefonica.net"];

function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

export function emailTypo(raw: string): string | null {
  const email = raw.trim().toLowerCase().replace(/\s+/g, "");
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  const user = email.slice(0, at);
  let host = email.slice(at + 1);
  if (!host) return null;
  // Terminaciones mal escritas: .con, .cmo, .co (solo en los conocidos), punto que falta…
  host = host.replace(/\.(con|cpm|cmo|vom|comm|om)$/, ".com").replace(/,/g, ".");
  if (DOMAINS.includes(host)) return host === email.slice(at + 1) ? null : `${user}@${host}`;
  if (/^(gmail|hotmail|outlook|yahoo|icloud)$/.test(host)) return `${user}@${host}.com`;
  let best: string | null = null;
  let bestD = 3;
  for (const d of DOMAINS) {
    const k = distance(host, d);
    if (k < bestD) {
      bestD = k;
      best = d;
    }
  }
  return best && bestD <= 2 ? `${user}@${best}` : null;
}
