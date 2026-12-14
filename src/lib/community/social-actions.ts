"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import sanitizeHtml from "sanitize-html";
import { SHARE_DAILY } from "@/lib/game/vm-rules";
import { linkify } from "@/lib/core/text";
import { guard, UserError } from "@/lib/core/errors";
import { requireAdmin, requireUser, revokeOtherSessions } from "@/lib/auth/auth";
import { db, newId, tx } from "@/lib/core/db";
import { defer } from "@/lib/core/defer";
import { notifyUserByEmail } from "@/lib/core/email";
import { levelFor } from "@/lib/rewards/levels";
import { xpOf } from "@/lib/game/game-rank";
import { limit } from "@/lib/auth/rate-limit";
import { audit } from "@/lib/auth/audit";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { MONDAY_CLASS, nextMondayClass } from "@/lib/courses/monday-class";
import { routeFor } from "@/lib/courses/first-route";

const str = (v: FormDataEntryValue | null, max = 5000) => String(v ?? "").trim().slice(0, max);

/** Foto de perfil: solo imágenes subidas a la escuela (una imagen de fuera podría espiar quién la ve). */
function ownImage(v: string): string | null {
  return /^\/(media\/public|seed)\/[\w.-]+\.(jpe?g|png|webp|gif|avif)$/i.test(v) ? v : null;
}

function postImageOk(src: string): boolean {
  if (/^\/(media|seed)\//.test(src) && !src.includes("..")) return true;
  try {
    const u = new URL(src);
    return u.protocol === "https:" && ["i.ytimg.com", "img.youtube.com"].includes(u.hostname);
  } catch {
    return false;
  }
}

function cleanHtml(html: string) {
  return sanitizeHtml(linkify(html), {
    allowedTags: [
      "p", "br", "strong", "b", "em", "i", "u", "s", "h2", "h3", "ul", "ol", "li",
      "a", "blockquote", "img", "hr", "code", "pre", "span", "div", "iframe",
    ],
    allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "alt"], iframe: ["src", "allow", "allowfullscreen"] },
    allowedClasses: { div: ["video-embed", "social-embed", "se-ig", "se-x", "se-tt", "se-fb"] },
    allowedIframeHostnames: ["www.youtube-nocookie.com", "www.youtube.com", "player.vimeo.com", "www.loom.com", "fast.wistia.net", "drive.google.com", "www.instagram.com", "platform.twitter.com", "www.tiktok.com", "www.facebook.com"],
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["https"], iframe: ["https"] },
    allowProtocolRelative: false,
    // Imágenes solo de la escuela (o miniaturas de YouTube): una imagen de otra web avisaría a esa web de quién lee el post
    exclusiveFilter: (f) => f.tag === "img" && !postImageOk(f.attribs.src ?? ""),
    transformTags: { a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer" }) },
  });
}

function cleanUrl(v: string): string | null {
  if (!v) return null;
  if (v.startsWith("/media/") || v.startsWith("/seed/")) return v;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

// ---------- Notificaciones ----------

type NotifKind = "like_post" | "like_comment" | "comment" | "reply";

async function notify(userId: string, actorId: string, kind: NotifKind, postId: string, targetId: string | null) {
  if (userId === actorId) return;
  // Un mismo «me gusta» quitado y vuelto a dar no genera avisos repetidos.
  if (kind.startsWith("like_") && await db.prepare("SELECT 1 FROM notifications WHERE user_id = ? AND actor_id = ? AND kind = ? AND target_id = ?").get(userId, actorId, kind, targetId)) return;
  await db.prepare("INSERT INTO notifications (id, user_id, actor_id, kind, post_id, target_id) VALUES (?, ?, ?, ?, ?, ?)").run(
        newId(), userId, actorId, kind, postId, targetId
      );
}

export type NotificationItem = {
  id: string;
  kind: NotifKind;
  post_id: string;
  post_title: string;
  actor_name: string;
  actor_avatar: string | null;
  created_at: string;
  read: boolean;
};

/** Últimas notificaciones del usuario; las marca como leídas. */
async function openNotificationsImpl(): Promise<NotificationItem[]> {
  const user = await requireUser();
  const rows = await db
      .prepare(
        `SELECT n.id, n.kind, n.post_id, p.title AS post_title, u.name AS actor_name, u.avatar AS actor_avatar, n.created_at,
         n.read_at IS NOT NULL AS read
       FROM notifications n JOIN users u ON u.id = n.actor_id JOIN posts p ON p.id = n.post_id
       WHERE n.user_id = ? ORDER BY n.created_at DESC LIMIT 30`
      )
      .all(user.id) as (Omit<NotificationItem, "read"> & { read: number })[];
  await db.prepare("UPDATE notifications SET read_at = datetime('now') WHERE user_id = ? AND read_at IS NULL").run(user.id);
  return rows.map((r) => ({ ...r, read: !!r.read }));
}

// ---------- Gamificación ----------

/** Marca como vistas las celebraciones (logros y subida de nivel). */
async function ackCelebrationsImpl() {
  const user = await requireUser();
  await db.prepare("UPDATE user_achievements SET seen_at = datetime('now') WHERE user_id = ? AND seen_at IS NULL").run(user.id);
  await db.prepare("UPDATE users SET last_rank = ? WHERE id = ?").run(levelFor(await xpOf(user.id)), user.id);
}

// ---------- Publicaciones ----------

async function savePostImpl(form: FormData) {
  const user = await requireUser();
  const id = str(form.get("id"));
  const title = str(form.get("title"), 200);
  const body = cleanHtml(String(form.get("body") ?? "").slice(0, 100_000));
  // El título es opcional; lo que no puede ir vacío es la publicación entera
  if (!title && !/<(img|iframe)\b/i.test(body) && !body.replace(/<[^>]*>|&nbsp;/g, "").trim()) throw new UserError("Escribe algo antes de publicar.");
  const categoryId = str(form.get("category_id")) || null;
  if (categoryId) {
    const cat = await db.prepare("SELECT admins_only FROM categories WHERE id = ?").get(categoryId) as { admins_only: number } | undefined;
    if (!cat) throw new UserError("Categoría no válida.");
    if (cat.admins_only && user.role !== "admin") throw new UserError("Solo los administradores pueden publicar en esa categoría.");
  }
  if (id) {
    const post = await db.prepare("SELECT user_id FROM posts WHERE id = ?").get(id) as { user_id: string } | undefined;
    if (!post || (post.user_id !== user.id && user.role !== "admin")) throw new UserError("No puedes editar esta publicación.");
    await db.prepare("UPDATE posts SET title = ?, body = ?, category_id = ?, updated_at = datetime('now') WHERE id = ?").run(
            title, body, categoryId, id
          );
    revalidatePath("/community", "layout");
    return id;
  }
  await limit(user, "post");
  const newPostId = newId();
  await db.prepare("INSERT INTO posts (id, user_id, category_id, title, body) VALUES (?, ?, ?, ?, ?)").run(
        newPostId, user.id, categoryId, title, body
      );
  revalidatePath("/community", "layout");
  return newPostId;
}

async function deletePostImpl(id: string) {
  const user = await requireUser();
  const post = await db.prepare("SELECT user_id FROM posts WHERE id = ?").get(id) as { user_id: string } | undefined;
  if (!post || (post.user_id !== user.id && user.role !== "admin")) throw new UserError("No puedes borrar esta publicación.");
  await db.prepare("DELETE FROM likes WHERE kind = 'comment' AND target_id IN (SELECT id FROM comments WHERE post_id = ?)").run(id);
  await db.prepare("DELETE FROM likes WHERE kind = 'post' AND target_id = ?").run(id);
  await db.prepare("DELETE FROM posts WHERE id = ?").run(id);
  if (post.user_id !== user.id) await audit(user.id, "borrar-publicacion-ajena", id);
  revalidatePath("/community", "layout");
  redirect("/community");
}

async function togglePinImpl(id: string) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:togglePin", id);
  await db.prepare("UPDATE posts SET pinned = 1 - pinned WHERE id = ?").run(id);
  revalidatePath("/community", "layout");
}

async function toggleLikeImpl(kind: "post" | "comment", targetId: string) {
  const user = await requireUser();
  if (kind !== "post" && kind !== "comment") throw new UserError("Acción no válida.");
  await limit(user, "like");
  const table = kind === "post" ? "posts" : "comments";
  const target = await db
      .prepare(`SELECT user_id, ${kind === "post" ? "id" : "post_id"} AS post_id FROM ${table} WHERE id = ?`)
      .get(targetId) as { user_id: string; post_id: string } | undefined;
  if (!target) return;
  if (target.user_id === user.id) throw new UserError("Tus propios Paúntos te los dan los demás 😉");
  const exists = await db.prepare("SELECT 1 FROM likes WHERE user_id = ? AND kind = ? AND target_id = ?").get(user.id, kind, targetId);
  if (exists) await db.prepare("DELETE FROM likes WHERE user_id = ? AND kind = ? AND target_id = ?").run(user.id, kind, targetId);
  else {
    await db.prepare("INSERT INTO likes (user_id, kind, target_id, author_id) VALUES (?, ?, ?, ?)").run(user.id, kind, targetId, target.user_id);
    await notify(target.user_id, user.id, kind === "post" ? "like_post" : "like_comment", target.post_id, targetId);
  }
  revalidatePath("/", "layout");
}

/** Has compartido una publicación fuera: 1 Paúnto (como mucho SHARE_DAILY veces al día). Devuelve si ha sumado. */
async function sharePostImpl(postId: string) {
  const user = await requireUser();
  if (!(await db.prepare("SELECT 1 FROM posts WHERE id = ?").get(String(postId)))) return { point: false };
  const today = (await db.prepare("SELECT COUNT(*) AS n FROM post_shares WHERE user_id = ? AND at >= datetime('now', '-1 day')").get(user.id)) as { n: number };
  if (Number(today.n) >= SHARE_DAILY) return { point: false };
  await db.prepare("INSERT INTO post_shares (user_id, post_id) VALUES (?, ?)").run(user.id, String(postId));
  return { point: true };
}

async function addCommentImpl(postId: string, body: string, parentId?: string | null) {
  const user = await requireUser();
  const text = String(body ?? "").trim().slice(0, 5000);
  if (!text) return;
  await limit(user, "comment");
  const post = await db.prepare("SELECT user_id, title FROM posts WHERE id = ?").get(postId) as { user_id: string; title: string } | undefined;
  if (!post) throw new UserError("La publicación ya no existe.");
  const parent = parentId
    ? (await db.prepare("SELECT user_id FROM comments WHERE id = ? AND post_id = ?").get(parentId, postId) as { user_id: string } | undefined)
    : undefined;
  const commentId = newId();
  await db.prepare("INSERT INTO comments (id, post_id, user_id, parent_id, body) VALUES (?, ?, ?, ?, ?)").run(
        commentId, postId, user.id, parent ? (parentId ?? null) : null, text
      );
  await notify(post.user_id, user.id, "comment", postId, commentId);
  if (parent && parent.user_id !== post.user_id) await notify(parent.user_id, user.id, "reply", postId, commentId);
  const snippet = text.length > 140 ? `${text.slice(0, 140)}…` : text;
  if (post.user_id !== user.id) {
    defer(() =>
      notifyUserByEmail(post.user_id, {
        subject: `💬 ${user.name} ha comentado en «${post.title}»`,
        title: `${user.name} te ha respondido en Comunidad`,
        body: `En «${post.title}»: «${snippet}»`,
        ctaLabel: "Ver conversación",
        ctaPath: `/community/${postId}`,
      }),
    );
  }
  if (parent && parent.user_id !== user.id && parent.user_id !== post.user_id) {
    defer(() =>
      notifyUserByEmail(parent.user_id, {
        subject: `💬 ${user.name} ha respondido a tu comentario`,
        title: `${user.name} te ha respondido en Comunidad`,
        body: `En «${post.title}»: «${snippet}»`,
        ctaLabel: "Ver respuesta",
        ctaPath: `/community/${postId}`,
      }),
    );
  }
  revalidatePath("/community", "layout");
}

async function deleteCommentImpl(id: string) {
  const user = await requireUser();
  const c = await db.prepare("SELECT user_id FROM comments WHERE id = ?").get(id) as { user_id: string } | undefined;
  if (!c || (c.user_id !== user.id && user.role !== "admin")) throw new UserError("No puedes borrar este comentario.");
  await db.prepare(
        "DELETE FROM likes WHERE kind = 'comment' AND (target_id = ? OR target_id IN (SELECT id FROM comments WHERE parent_id = ?))"
      ).run(id, id);
  await db.prepare("DELETE FROM comments WHERE id = ?").run(id);
  revalidatePath("/community", "layout");
}

// ---------- Categorías ----------

async function saveCategoriesImpl(cats: { id?: string; name: string; emoji: string; admins_only: boolean }[]) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:saveCategories", "");
  const keep = new Set<string>();
  await tx(async () => {
    for (const [i, c] of cats.entries()) {
      const name = c.name.trim().slice(0, 40);
      if (!name) continue;
      const emoji = c.emoji.trim().slice(0, 8);
      if (c.id && await db.prepare("SELECT 1 FROM categories WHERE id = ?").get(c.id)) {
        await db.prepare("UPDATE categories SET name = ?, emoji = ?, admins_only = ?, position = ? WHERE id = ?").run(
                    name, emoji, c.admins_only ? 1 : 0, i, c.id
                  );
        keep.add(c.id);
      } else {
        const id = newId();
        await db.prepare("INSERT INTO categories (id, name, emoji, admins_only, position) VALUES (?, ?, ?, ?, ?)").run(
                    id, name, emoji, c.admins_only ? 1 : 0, i
                  );
        keep.add(id);
      }
    }
    const all = (await db.prepare("SELECT id FROM categories").all() as { id: string }[]).map((r) => r.id);
    for (const id of all) if (!keep.has(id)) await db.prepare("DELETE FROM categories WHERE id = ?").run(id);
  });
  revalidatePath("/community", "layout");
}

// ---------- Calendario ----------

async function saveEventImpl(form: FormData) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:saveEvent", "");
  const id = str(form.get("id"));
  const title = str(form.get("title"), 200);
  const startsAt = str(form.get("starts_at"), 40);
  if (!title) throw new UserError("El evento necesita un título.");
  if (!startsAt || Number.isNaN(Date.parse(startsAt))) throw new UserError("Pon una fecha y hora válidas.");
  const values = [
    title,
    cleanHtml(String(form.get("description") ?? "")),
    new Date(startsAt).toISOString(),
    Math.min(24 * 60, Math.max(5, Number(form.get("duration_min")) || 60)),
    cleanUrl(str(form.get("link"))),
    cleanUrl(str(form.get("cover"))),
    form.get("recurrence") === "weekly" ? "weekly" : "none",
  ];
  if (id) {
    await db.prepare(
            "UPDATE events SET title = ?, description = ?, starts_at = ?, duration_min = ?, link = ?, cover = ?, recurrence = ? WHERE id = ?"
          ).run(...values, id);
  } else {
    await db.prepare(
            "INSERT INTO events (title, description, starts_at, duration_min, link, cover, recurrence, id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
          ).run(...values, newId());
  }
  revalidatePath("/calendar");
}

// ---------- Primera semana: el objetivo del alumno ----------

/** Elige qué quiere conseguir (su ruta de 5 lecciones) o «none» para no tener ruta. */
async function chooseGoalImpl(goal: string) {
  const user = await requireUser();
  if (goal !== "none" && !routeFor(goal)) throw new UserError("Ese objetivo no existe.");
  await db.prepare("UPDATE users SET goal = ? WHERE id = ?").run(goal, user.id);
  // El objetivo viaja con la sesión: se actualiza también aquí para que la página que se repinta ya lo vea
  user.goal = goal;
  revalidatePath("/classroom", "layout");
}

/** Un clic: la clase del próximo lunes a las 19:00 de España, de 1 h 30 min, con su enlace de Zoom.
 *  Si esa clase ya estaba creada, solo le cambia el enlace (no la duplica). */
async function scheduleMondayClassImpl(rawLink: string) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:scheduleMondayClass", "");
  const link = cleanUrl(str(rawLink));
  if (!link) throw new UserError("Pega el enlace de Zoom (empieza por https://).");
  const startsAt = nextMondayClass().toISOString();
  const existing = await db.prepare("SELECT id FROM events WHERE starts_at = ?").get(startsAt) as { id: string } | undefined;
  if (existing) {
    await db.prepare("UPDATE events SET link = ? WHERE id = ?").run(link, existing.id);
  } else {
    // Portada: la del curso «Lunes de Skool», si existe
    const cover = (await db.prepare("SELECT cover FROM courses WHERE title LIKE 'Lunes de Skool%' AND cover IS NOT NULL LIMIT 1").get() as { cover: string } | undefined)?.cover ?? null;
    await db.prepare(
            "INSERT INTO events (title, description, starts_at, duration_min, link, cover, recurrence, id) VALUES (?, '', ?, ?, ?, ?, 'none', ?)"
          ).run(MONDAY_CLASS.title, startsAt, MONDAY_CLASS.durationMin, link, cover, newId());
  }
  revalidatePath("/calendar");
  return { startsAt, updated: !!existing };
}

async function deleteEventImpl(id: string) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:deleteEvent", id);
  await db.prepare("DELETE FROM events WHERE id = ?").run(id);
  revalidatePath("/calendar");
}

// ---------- Perfil ----------

async function updateProfileImpl(form: FormData) {
  const user = await requireUser();
  await limit(user, "profile");
  const name = str(form.get("name"), 80);
  if (!name) throw new UserError("Tu nombre no puede estar vacío.");
  const lat = Number(form.get("lat"));
  const lng = Number(form.get("lng"));
  const hasPos = String(form.get("lat") ?? "") !== "" && String(form.get("lng") ?? "") !== "" && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  await db.prepare("UPDATE users SET name = ?, bio = ?, avatar = ?, location = ?, lat = ?, lng = ? WHERE id = ?").run(
        name,
        str(form.get("bio"), 500),
        ownImage(str(form.get("avatar"), 300)),
        str(form.get("location"), 120) || null,
        hasPos ? Math.round(lat * 100) / 100 : null,
        hasPos ? Math.round(lng * 100) / 100 : null,
        user.id
      );
  revalidatePath("/", "layout");
}

async function changePasswordImpl(current: string, next: string) {
  const user = await requireUser();
  // Frena a quien intente adivinar la contraseña actual con una sesión robada.
  await limit(user, "password");
  if (typeof current !== "string" || typeof next !== "string") throw new UserError("Datos no válidos.");
  const weak = passwordProblem(next, user.email);
  if (weak) throw new UserError(weak);
  if (next === current) throw new UserError("La nueva contraseña tiene que ser distinta de la actual.");
  const row = await db.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
  if (!verifyPassword(current, row.password_hash)) throw new UserError("La contraseña actual no es correcta.");
  await db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(next), user.id);
  await revokeOtherSessions(user.id);
  await audit(user.id, "cambio-contraseña");
  return "Contraseña cambiada ✓ (se ha cerrado la sesión en los demás dispositivos)";
}

// ---------- Miembros (admin) ----------

/** Crea un miembro con una contraseña temporal, que se devuelve una sola vez para dársela. */
async function addMemberImpl(name: string, email: string): Promise<string> {
  await requireAdmin();
  const n = name.trim().slice(0, 80);
  const e = email.trim().toLowerCase().slice(0, 200);
  if (!n || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new UserError("Escribe un nombre y un email válidos.");
  if (await db.prepare("SELECT 1 FROM users WHERE email = ?").get(e)) throw new UserError("Ya hay un miembro con ese email.");
  const temp = randomBytes(9).toString("base64url"); // 12 caracteres al azar
  await db.prepare("INSERT INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, 'member')").run(newId(), e, n, hashPassword(temp));
  await audit((await requireAdmin()).id, "añadir-miembro", e);
  revalidatePath("/members");
  return temp;
}

/** Contraseña nueva para un miembro que la ha olvidado: se devuelve una sola vez y se cierran sus sesiones. */
async function resetMemberPasswordImpl(userId: string): Promise<string> {
  const me = await requireAdmin();
  if (typeof userId !== "string") throw new UserError("Datos no válidos.");
  if (userId === me.id) throw new UserError("Tu propia contraseña se cambia en Mi perfil.");
  const target = (await db.prepare("SELECT email, role FROM users WHERE id = ?").get(userId)) as { email: string; role: string } | undefined;
  if (!target) throw new UserError("Ese miembro ya no existe.");
  if (target.role === "admin") throw new UserError("A otro administrador no se le cambia la contraseña desde aquí.");
  const temp = randomBytes(9).toString("base64url"); // 12 caracteres al azar
  await db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(temp), userId);
  await db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  await audit(me.id, "nueva-contraseña-miembro", target.email);
  return temp;
}

async function setRoleImpl(userId: string, role: "admin" | "member") {
  const me = await requireAdmin();
  if (userId === me.id) throw new UserError("No puedes cambiar tu propio rol.");
  const target = await db.prepare("SELECT email FROM users WHERE id = ?").get(userId) as { email: string } | undefined;
  if (!target) throw new UserError("Ese miembro ya no existe.");
  await db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role === "admin" ? "admin" : "member", userId);
  // Al quitar permisos, se cierran sus sesiones para que vuelva a entrar ya como miembro.
  if (role !== "admin") await db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  if (target) await audit(me.id, role === "admin" ? "hacer-admin" : "quitar-admin", target.email);
  revalidatePath("/members");
}

async function removeMemberImpl(userId: string) {
  const me = await requireAdmin();
  if (userId === me.id) throw new UserError("No puedes eliminarte a ti mismo.");
  const target = await db.prepare("SELECT email FROM users WHERE id = ?").get(userId) as { email: string } | undefined;
  // Primero se cierran sus sesiones (por si acaso), después se borra la cuenta.
  await db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  await db.prepare("DELETE FROM users WHERE id = ?").run(userId);
  if (target) await audit(me.id, "eliminar-miembro", target.email);
  revalidatePath("/", "layout");
}

// ---------- Acerca de y niveles (admin) ----------

async function updateAboutImpl(form: FormData) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:updateAbout", "");
  await db.prepare("UPDATE community SET about_html = ?, about_media = ?, price_text = ?, description = ? WHERE id = 1").run(
        cleanHtml(String(form.get("about_html") ?? "")),
        cleanUrl(str(form.get("about_media"))),
        str(form.get("price_text"), 120),
        str(form.get("description"), 300)
      );
  revalidatePath("/", "layout");
}

// ---------- Acciones públicas (los errores esperados vuelven como valor, ver errors.ts) ----------

export async function openNotifications(...args: Parameters<typeof openNotificationsImpl>) {
  return guard(openNotificationsImpl, args);
}
export async function savePost(...args: Parameters<typeof savePostImpl>) {
  return guard(savePostImpl, args);
}
export async function deletePost(...args: Parameters<typeof deletePostImpl>) {
  return guard(deletePostImpl, args);
}
export async function togglePin(...args: Parameters<typeof togglePinImpl>) {
  return guard(togglePinImpl, args);
}
export async function toggleLike(...args: Parameters<typeof toggleLikeImpl>) {
  return guard(toggleLikeImpl, args);
}
export async function sharePost(...args: Parameters<typeof sharePostImpl>) {
  return guard(sharePostImpl, args);
}
export async function addComment(...args: Parameters<typeof addCommentImpl>) {
  return guard(addCommentImpl, args);
}
export async function deleteComment(...args: Parameters<typeof deleteCommentImpl>) {
  return guard(deleteCommentImpl, args);
}
export async function saveCategories(...args: Parameters<typeof saveCategoriesImpl>) {
  return guard(saveCategoriesImpl, args);
}
export async function saveEvent(...args: Parameters<typeof saveEventImpl>) {
  return guard(saveEventImpl, args);
}
export async function scheduleMondayClass(...args: Parameters<typeof scheduleMondayClassImpl>) {
  return guard(scheduleMondayClassImpl, args);
}
export async function chooseGoal(...args: Parameters<typeof chooseGoalImpl>) {
  return guard(chooseGoalImpl, args);
}
export async function deleteEvent(...args: Parameters<typeof deleteEventImpl>) {
  return guard(deleteEventImpl, args);
}
export async function updateProfile(...args: Parameters<typeof updateProfileImpl>) {
  return guard(updateProfileImpl, args);
}
export async function changePassword(...args: Parameters<typeof changePasswordImpl>) {
  return guard(changePasswordImpl, args);
}
export async function addMember(...args: Parameters<typeof addMemberImpl>) {
  return guard(addMemberImpl, args);
}
export async function resetMemberPassword(...args: Parameters<typeof resetMemberPasswordImpl>) {
  return guard(resetMemberPasswordImpl, args);
}
export async function setRole(...args: Parameters<typeof setRoleImpl>) {
  return guard(setRoleImpl, args);
}
export async function removeMember(...args: Parameters<typeof removeMemberImpl>) {
  return guard(removeMemberImpl, args);
}
export async function updateAbout(...args: Parameters<typeof updateAboutImpl>) {
  return guard(updateAboutImpl, args);
}
export async function ackCelebrations(...args: Parameters<typeof ackCelebrationsImpl>) {
  return guard(ackCelebrationsImpl, args);
}
