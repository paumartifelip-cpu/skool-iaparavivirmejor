"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSession, getCurrentUser, nowSql, requireAdmin } from "@/lib/auth/auth";
import { audit } from "@/lib/auth/audit";
import { accesoCerrado, accesoUsadoPor, MAX_DAYS, MAX_PEOPLE, newAccesoCode, type Acceso, type Cerrado } from "@/lib/auth/accesos";
import { clientIp } from "@/lib/auth/client-ip";
import { freshCode, INVITE_KINDS, inviteCode, inviteValid, puertaDe, setInviteCode, TRIAL_DAYS, type InviteKind } from "@/lib/auth/invite";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { db, newId, tx } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";
import { planDaysLeft, PLAN_AVISO } from "@/lib/billing/trial";
import { stillCharged } from "@/lib/billing/membership";
import { canEmail, sendInviteEmail, sendWelcomeEmail } from "@/lib/core/email";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Como mucho tantas cuentas nuevas por conexión cada hora: si el enlace acaba en manos de un robot no puede crear cientos, pero en una charla con 15 personas en el mismo wifi entran todas. */
const PER_IP_HOUR = 20;

const CERRADO: Record<Cerrado, string> = {
  usado: "Este acceso ya se ha usado. Si fuiste tú, entra con tu email y tu contraseña.",
  caducado: "Este acceso ya ha caducado. Pídele a Pau uno nuevo.",
  apagado: "Este enlace ya no vale. Pídele a Pau el nuevo.",
};
const masDias = (desde: number, days: number) => new Date(desde + days * 864e5).toISOString().slice(0, 19).replace("T", " ");
/** Con un acceso de 1 o 2 días no se manda el correo «te quedan 2 días»: llegaría nada más entrar. */
const mailStep = (days: number) => (days <= 2 ? 1 : 0);
const mailStepDe = (a: Acceso) => (a.ends_at ? (planDaysLeft(a.ends_at) <= PLAN_AVISO ? 1 : 0) : mailStep(Number(a.days)));
const deSkool = (a: Acceso) => (a.kind === "skool" ? "skool" : null);
/** Gasta un hueco del acceso. Va dentro de tx con la llave del acceso: dos personas a la vez no entran con un enlace de una. */
async function gastar(a: Acceso, userId: string) {
  const now = (await db.prepare("SELECT * FROM accesos WHERE id = ?").get(a.id)) as Acceso | undefined;
  const c = now ? await accesoCerrado(now) : "apagado";
  if (c) throw new UserError(CERRADO[c]);
  await db.prepare("INSERT INTO accesos_usos (acceso_id, user_id) VALUES (?, ?)").run(a.id, userId);
}

/** Alta con el enlace de invitación: se crea la cuenta y entra al momento. Devuelve el error para la pantalla, si lo hay. */
export async function joinWithInvite(_prev: string | null, form: FormData): Promise<string | null> {
  if (await getCurrentUser()) redirect("/inicio");
  const code = String(form.get("code") ?? "");
  const puerta = await puertaDe(code);
  if (!puerta) return "Este enlace ya no vale. Pídele a Pau el nuevo.";
  if (puerta.cerrado) return CERRADO[puerta.cerrado];
  const { kind, days, acceso } = puerta;
  // Sin casilla trampa: el autocompletado de Chrome la rellenaba y echaba a personas de verdad. De los robots se ocupa PER_IP_HOUR.
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(form.get("password") ?? "").trim();
  if (!name) return "Escribe tu nombre.";
  if (!EMAIL.test(email)) return "Ese email no parece correcto. Revísalo.";
  const weak = passwordProblem(password, email);
  if (weak) return weak;

  const ip = clientIp(await headers());
  const key = `invite:${ip}`;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (n > PER_IP_HOUR) return "Se han creado varias cuentas seguidas desde aquí. Espera un rato y vuelve a probar.";

  const had = (await db.prepare("SELECT access FROM users WHERE email = ?").get(email)) as { access: string } | undefined;
  if (had && acceso)
    return had.access === "pago"
      ? `Ya tienes una cuenta con ese email. Entra con tu contraseña y después vuelve a tocar este mismo enlace: ${acceso.ends_at ? "tendrás tu plan de Skool aquí" : days === 1 ? "se te sumará 1 día" : `se te sumarán los ${days} días`}.`
      : "Ya tienes una cuenta con ese email y puedes entrar siempre. Entra con tu contraseña.";
  if (had)
    return kind === "libre" && had.access === "pago"
      ? "Ya tienes una cuenta con ese email. Entra con tu contraseña y después vuelve a tocar este mismo enlace: tu cuenta pasará a ser gratis."
      : "Ya tienes una cuenta con ese email. Entra con tu contraseña (si no la recuerdas, toca «¿Has olvidado tu contraseña?»).";
  const id = newId();
  try {
    if (acceso)
      await tx(async () => {
        await gastar(acceso, id);
        await db
          .prepare("INSERT INTO users (id, email, name, password_hash, role, access, trial_until, trial_mail, trial_kind) VALUES (?, ?, ?, ?, 'member', 'pago', ?, ?, ?)")
          .run(id, email, name, hashPassword(password), acceso.ends_at ?? masDias(Date.now(), days), mailStepDe(acceso), deSkool(acceso));
      }, `acc:${acceso.id}`);
    else if (days)
      // Prueba gratis: cuenta de pago que entra sin pagar hasta trial_until; luego la escuela le lleva a pagar (canEnter)
      await db
        .prepare("INSERT INTO users (id, email, name, password_hash, role, access, trial_until) VALUES (?, ?, ?, ?, 'member', 'pago', datetime('now', ?))")
        .run(id, email, name, hashPassword(password), `+${days} days`);
    else await db.prepare("INSERT INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, 'member')").run(id, email, name, hashPassword(password));
  } catch (e) {
    if (e instanceof UserError) return e.message;
    // Dos clics a la vez en «Crear mi cuenta»: la segunda choca con la primera, que ya ha creado la cuenta.
    if ((e as { code?: string }).code === "23505") return "Ya tienes una cuenta con ese email. Entra con tu contraseña.";
    throw e;
  }
  await audit(id, acceso ? "alta-con-acceso" : "alta-con-enlace", acceso ? `${acceso.name} (${acceso.ends_at ? `Skool, hasta ${acceso.ends_at}` : `${days} días`})` : days ? `${email} (prueba ${days} días)` : email);
  await createSession(id);
  // Correo de bienvenida (Pau, 17-12-2026). Si falla no pasa nada: la cuenta ya está creada.
  await sendWelcomeEmail(email, name, days, acceso?.ends_at ?? null).catch(() => false);
  revalidatePath("/members");
  redirect("/inicio");
}

/**
 * Quien ya tenía cuenta de prueba (o se dio de baja) y recibe después el enlace gratis para siempre: su cuenta pasa a ser
 * de acceso libre. Antes el enlace no le decía nada y la escuela le pedía pagar.
 */
export async function claimFreeInvite(_prev: string | null, form: FormData): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if ((await inviteValid(String(form.get("code") ?? ""))) !== "libre") return "Este enlace ya no vale. Pídele a Pau el nuevo.";
  if (await stillCharged(user.id)) return "Ahora mismo pagas una suscripción. Cancélala primero en «Mi suscripción» y vuelve a tocar este enlace.";
  await db.prepare("UPDATE users SET access = 'libre' WHERE id = ? AND access = 'pago'").run(user.id);
  await audit(user.id, "acceso-libre-con-enlace");
  revalidatePath("/members");
  redirect("/inicio");
}

/** Ya tiene cuenta (se le acabaron los días, o aún le quedan) y toca un acceso con nombre: se le suman los días. Una vez por acceso. */
export async function claimAcceso(_prev: string | null, form: FormData): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const puerta = await puertaDe(String(form.get("code") ?? ""));
  if (!puerta?.acceso) return CERRADO.apagado;
  const a = puerta.acceso;
  if (user.access !== "pago") redirect("/inicio");
  if (await stillCharged(user.id)) return "Ahora mismo pagas una suscripción: ya puedes entrar y no necesitas este acceso.";
  if (await accesoUsadoPor(a.id, user.id)) return "Ya has usado este acceso. Pídele a Pau uno nuevo.";
  if (puerta.cerrado) return CERRADO[puerta.cerrado];
  try {
    await tx(async () => {
      await gastar(a, user.id);
      const u = (await db.prepare("SELECT trial_until FROM users WHERE id = ?").get(user.id)) as { trial_until: string | null };
      const desde = u.trial_until && u.trial_until > nowSql() ? Date.parse(`${u.trial_until.replace(" ", "T")}Z`) : Date.now();
      // Plan de Skool: hasta su día (si ya tenía más, no se le quita). Días gratis: se suman.
      const hasta = a.ends_at ? (u.trial_until && u.trial_until > a.ends_at ? u.trial_until : a.ends_at) : masDias(desde, Number(a.days));
      await db.prepare("UPDATE users SET trial_until = ?, trial_mail = ?, trial_kind = COALESCE(?, trial_kind) WHERE id = ?").run(hasta, mailStepDe(a), deSkool(a), user.id);
    }, `acc:${a.id}`, `u:${user.id}`);
  } catch (e) {
    if (e instanceof UserError) return e.message;
    if ((e as { code?: string }).code === "23505") return "Ya has usado este acceso. Pídele a Pau uno nuevo.";
    throw e;
  }
  await audit(user.id, "dias-con-acceso", `${a.name} (${a.ends_at ? `Skool, hasta ${a.ends_at}` : `${a.days} días`})`);
  revalidatePath("/members");
  redirect("/inicio");
}

/** Pau crea un acceso con nombre: los días que quiera, para cuánta gente y, si quiere, hasta qué día se puede usar (incluido, hora de España). */
async function createAccesoImpl(v: { kind: "gratis" | "skool"; name: string; days: number; people: number; until: string }): Promise<string> {
  const me = await requireAdmin();
  const name = String(v.name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (!name) throw new UserError("Escribe para quién es.");
  if (v.kind === "skool") {
    // Ya ha pagado en Skool: entra hasta el día de su renovación (incluido). Siempre para una sola persona.
    const end = /^\d{4}-\d{2}-\d{2}$/.test(String(v.until)) ? finDelDia(v.until) : NaN;
    if (!Number.isFinite(end)) throw new UserError("Pon los días que le quedan o el día que se renueva su plan.");
    if (end <= Date.now()) throw new UserError("Ese día ya ha pasado. Elige otro.");
    if (end > Date.now() + 800 * 864e5) throw new UserError("Ese día está muy lejos. Revisa la fecha.");
    const code = await newAccesoCode();
    await db.prepare("INSERT INTO accesos (id, code, name, days, max_uses, kind, ends_at) VALUES (?, ?, ?, 0, 1, 'skool', ?)").run(newId(), code, name, masDias(end, 0));
    await audit(me.id, "acceso-nuevo", `${name} (Skool, hasta ${v.until})`);
    revalidatePath("/members/enlaces");
    return code;
  }
  const days = Number(v.days);
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) throw new UserError(`Los días tienen que ser un número entre 1 y ${MAX_DAYS}.`);
  const people = Number(v.people);
  if (!Number.isInteger(people) || people < 1 || people > MAX_PEOPLE) throw new UserError(`Las personas tienen que ser un número entre 1 y ${MAX_PEOPLE}.`);
  let expires: string | null = null;
  if (v.until) {
    const end = /^\d{4}-\d{2}-\d{2}$/.test(v.until) ? finDelDia(v.until) : NaN;
    if (!Number.isFinite(end)) throw new UserError("Revisa la fecha.");
    if (end <= Date.now()) throw new UserError("Esa fecha ya ha pasado. Elige otra.");
    expires = masDias(end, 0);
  }
  const code = await newAccesoCode();
  await db.prepare("INSERT INTO accesos (id, code, name, days, max_uses, expires_at) VALUES (?, ?, ?, ?, ?, ?)").run(newId(), code, name, days, people, expires);
  await audit(me.id, "acceso-nuevo", `${name} (${days} días, ${people} pers.)`);
  revalidatePath("/members/enlaces");
  return code;
}
/** Las 24:00 de ese día en España, en milisegundos (con su hora de verano o de invierno). */
function finDelDia(day: string): number {
  const utc = Date.parse(`${day}T00:00:00Z`) + 864e5;
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", hourCycle: "h23" }).format(new Date(utc)));
  return utc - h * 36e5;
}
export async function createAcceso(...a: Parameters<typeof createAccesoImpl>) {
  return guard(createAccesoImpl, a);
}

/** Pau apaga un acceso (nadie más entra con él; quien ya está dentro sigue) o lo vuelve a encender. */
async function setAccesoOffImpl(id: string, off: boolean): Promise<boolean> {
  const me = await requireAdmin();
  const r = await db.prepare("UPDATE accesos SET off = ? WHERE id = ?").run(off ? 1 : 0, String(id));
  if (!r.changes) throw new UserError("Ese acceso ya no existe. Recarga la página.");
  await audit(me.id, off ? "acceso-apagado" : "acceso-encendido", String(id));
  revalidatePath("/members/enlaces");
  return off;
}
export async function setAccesoOff(...a: Parameters<typeof setAccesoOffImpl>) {
  return guard(setAccesoOffImpl, a);
}

/** Pau cambia el enlace (el viejo deja de valer) o lo apaga. Devuelve el código nuevo («» si lo ha apagado). */
async function changeInviteImpl(on: boolean, kind: InviteKind = "libre"): Promise<string> {
  const me = await requireAdmin();
  if (!INVITE_KINDS.includes(kind)) throw new Error("Enlace no válido");
  const code = on ? await freshCode() : "";
  await setInviteCode(code, kind);
  await audit(me.id, on ? "enlace-invitacion-nuevo" : "enlace-invitacion-apagado", kind);
  revalidatePath("/members");
  return code;
}
export async function changeInvite(...a: Parameters<typeof changeInviteImpl>) {
  return guard(changeInviteImpl, a);
}

/** Pau manda la invitación por correo (Pau, 17-12-2026): el mismo enlace que por WhatsApp, con el aspecto del correo de bienvenida. */
async function emailInviteImpl(to: string, kind: InviteKind = "libre"): Promise<string> {
  const me = await requireAdmin();
  if (!INVITE_KINDS.includes(kind)) throw new Error("Enlace no válido");
  const email = to.trim().toLowerCase().replace(/\s+/g, "");
  if (!EMAIL.test(email) || email.length > 200) throw new UserError("Revisa el email: le falta algo (por ejemplo, la @ o el «.com»).");
  if (!canEmail()) throw new UserError("El correo no está configurado: no se puede enviar.");
  const code = await inviteCode(false, kind);
  if (!code) throw new UserError("Este enlace está apagado: créalo primero.");
  const ok = await sendInviteEmail(email, code, kind === "libre" ? 0 : TRIAL_DAYS[kind]);
  if (!ok) throw new UserError("No se ha podido enviar. Prueba otra vez en un momento.");
  await audit(me.id, "invitacion-por-correo", kind);
  return email;
}
export async function emailInvite(...a: Parameters<typeof emailInviteImpl>) {
  return guard(emailInviteImpl, a);
}
