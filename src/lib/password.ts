import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, "hex");
  const b = scryptSync(password, salt, 64);
  return a.length === b.length && timingSafeEqual(a, b);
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
  if (user && user.length >= 4 && low.includes(user)) return "La contraseña no puede contener tu email.";
  if (/^\d+$/.test(password) && password.length < 12) return "Solo números es fácil de adivinar: mezcla letras y números (o usa 12+ cifras).";
  return null;
}
