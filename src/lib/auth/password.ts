import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Formato actual: «s2$N$sal$hash» (scrypt con N = 2^15: el doble de trabajo para quien intente adivinarla).
 * Formato antiguo: «sal:hash» (N = 2^14). Se sigue aceptando y se cambia al nuevo cuando la persona entra.
 */
const N = 2 ** 15;
const opts = (n: number) => ({ N: n, r: 8, p: 1, maxmem: 256 * n * 8 });

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64, opts(N)).toString("hex");
  return `s2$${N}$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  let n = 2 ** 14;
  let salt: string | undefined;
  let hash: string | undefined;
  if (stored.startsWith("s2$")) {
    const [, cost, s, h] = stored.split("$");
    n = Number(cost);
    if (!Number.isInteger(n) || n < 2 ** 14 || n > 2 ** 17 || (n & (n - 1)) !== 0) return false;
    salt = s;
    hash = h;
  } else {
    [salt, hash] = stored.split(":");
  }
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, "hex");
  const b = scryptSync(password, salt, 64, opts(n));
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Lo mismo, perdonando los espacios del principio y del final: al copiarla o con el teclado del móvil se cuela uno.
 * También vale al revés: hubo contraseñas guardadas con ese espacio. Hace siempre las mismas cuentas cuando falla.
 */
export function matchPassword(password: string, stored: string): boolean {
  const trimmed = password.trim();
  return [...new Set([password, trimmed, `${trimmed} `])].some((p) => verifyPassword(p, stored));
}

/** La contraseña está guardada con un formato antiguo o más débil: conviene volver a guardarla. */
export function needsRehash(stored: string): boolean {
  return !stored.startsWith(`s2$${N}$`);
}

// Las contraseñas más usadas (y las típicas en español): las primeras que prueba cualquier atacante.
const COMMON = new Set(
  (
    "12345678 123456789 1234567890 password password1 contraseña contrasena qwerty123 qwertyui 11111111 00000000 " +
    "abcd1234 abc12345 iloveyou teamo123 tequiero 87654321 12341234 asdfghjk zxcvbnm1 passw0rd admin123 " +
    "administrador bienvenido barcelona realmadrid 1q2w3e4r 1qaz2wsx superman princesa futbol123 hola1234 " +
    "skool123 vivirmejor iaparavivirmejor"
  ).split(" ")
);

/** Devuelve el motivo si la contraseña es demasiado débil, o null si vale. */
export function passwordProblem(password: string, email = ""): string | null {
  if (password.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (password.length > 200) return "La contraseña es demasiado larga.";
  const low = password.toLowerCase();
  if (COMMON.has(low) || /^(.)\1+$/.test(password)) return "Esa contraseña es de las más usadas: elige otra más personal.";
  const user = email.split("@")[0]?.toLowerCase();
  if (user && user.length >= 4 && low.includes(user)) return `Tu contraseña lleva «${user}», que es lo que va antes de la @ de tu email: es lo primero que probaría alguien. Cambia esa parte.`;
  if (/^\d+$/.test(password) && password.length < 12) return "Solo números es fácil de adivinar: mezcla letras y números (o usa 12+ cifras).";
  return null;
}
