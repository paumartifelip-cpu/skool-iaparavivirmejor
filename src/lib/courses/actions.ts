"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import sanitizeHtml from "sanitize-html";
import { db, newId, tx } from "@/lib/core/db";
import { givePack, onLessonDone } from "@/lib/game/vm";
import { difficultyOf } from "@/lib/courses/course-difficulty";
import { guard, UserError } from "@/lib/core/errors";
import { courseVisibleTo, lessonCourseFor } from "@/lib/auth/access";
import { limit } from "@/lib/auth/rate-limit";
import { audit } from "@/lib/auth/audit";
import { clientIp } from "@/lib/auth/client-ip";
import { tryHoloCard } from "@/lib/rewards/holo";
import { createSession, destroySession, requireAdmin, requireUser } from "@/lib/auth/auth";
import { hashPassword, needsRehash, verifyPassword } from "@/lib/auth/password";
import { copiesOf } from "@/lib/courses/copies";
import { completePendingFor } from "@/lib/billing/membership";
import { COURSE_PACK_COINS, COURSE_PACKS_WEEK } from "@/lib/game/vm-rules";
import { QUIZ_PASS } from "@/lib/rewards/earn-rules";

const DUMMY_HASH = hashPassword("contraseña-que-nadie-usa");

// ---------- Acceso ----------

export async function loginAction(_prev: string | null, form: FormData): Promise<string | null> {
  const email = String(form.get("email") || "").trim().toLowerCase().slice(0, 200);
  const password = String(form.get("password") || "").slice(0, 200);
  const ip = clientIp(await headers());
  const keys = [`email:${email}`, `ip:${ip}`];

  // Límite: 5 fallos por email o 30 por IP cada 15 minutos.
  await db.prepare("DELETE FROM login_attempts WHERE at < datetime('now', '-15 minutes')").run();
  const fails = async (key: string) =>
    (await db.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE key = ?").get(key) as { n: number }).n;
  // Freno global: si llueven fallos de todas partes (ataque con muchas IPs), se ralentiza a todo el mundo.
  const total = (await db.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE key LIKE 'email:%'").get() as { n: number }).n;
  if (total > 300) await new Promise((r) => setTimeout(r, 2000));
  // El intento se apunta ANTES de comprobar la contraseña: aunque lleguen muchos a la vez, no se cuelan más de 5.
  const ins = db.prepare("INSERT INTO login_attempts (key) VALUES (?)");
  for (const k of keys) await ins.run(k);
  if ((await fails(keys[0])) > 5 || (await fails(keys[1])) > 30) {
    return "Demasiados intentos. Espera 15 minutos y vuelve a probar.";
  }

  const findUser = async () =>
    (await db.prepare("SELECT id, password_hash FROM users WHERE email = ?").get(email)) as { id: string; password_hash: string } | undefined;
  // Acaba de pagar y entra antes de que llegue el aviso de Stripe: se termina el alta ahora mismo.
  const user = (await findUser()) ?? ((await completePendingFor(email)) ? await findUser() : undefined);
  // Si el email no existe comprobamos igualmente contra un hash falso: así la respuesta tarda lo mismo
  // y no se puede averiguar quién es miembro midiendo el tiempo.
  // Al copiar la contraseña (del WhatsApp, de una nota…) se suele colar un espacio al principio o al final: también vale sin él.
  const trimmed = password.trim();
  const ok = !!user && (verifyPassword(password, user.password_hash) || (trimmed !== password && verifyPassword(trimmed, user.password_hash)));
  if (!user) verifyPassword(password, DUMMY_HASH);
  if (!ok) {
    if (user && (await fails(keys[0])) === 5) await audit(user.id, "login-bloqueado", "5 contraseñas incorrectas seguidas");
    // ¿Ha pedido plaza y Pau aún no le ha dado acceso? Solo se dice si acierta la contraseña que eligió
    // (se comprueba siempre, contra un hash falso si no hace falta, para que no se note en el tiempo de respuesta).
    const req = user ? undefined : ((await db.prepare("SELECT password_hash FROM join_requests WHERE email = ?").get(email).catch(() => undefined)) as
      | { password_hash: string | null }
      | undefined);
    if (verifyPassword(password, req?.password_hash ?? DUMMY_HASH) && req?.password_hash)
      return "Tu solicitud aún está pendiente: podrás entrar en cuanto Pau te dé acceso.";
    return "Email o contraseña incorrectos.";
  }
  // Contraseña buena: los intentos de este email (y el que acabamos de apuntar para la IP) no cuentan
  await db
    .prepare("DELETE FROM login_attempts WHERE ctid = (SELECT ctid FROM login_attempts WHERE key = ? ORDER BY at DESC LIMIT 1)")
    .run(keys[1]);
  if (needsRehash(user.password_hash)) await db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(password), user.id);
  await db.prepare("DELETE FROM login_attempts WHERE key = ?").run(keys[0]);
  await createSession(user.id);
  await audit(user.id, "login");
  redirect("/classroom");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

// ---------- Utilidades ----------

const str = (v: FormDataEntryValue | null, max = 5000) => String(v ?? "").trim().slice(0, max);

function cleanHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "strong", "b", "em", "i", "u", "s", "h1", "h2", "h3", "ul", "ol", "li",
      "a", "blockquote", "img", "hr", "code", "pre", "span", "div", "iframe",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt"],
      iframe: ["src", "allow", "allowfullscreen"],
    },
    allowedClasses: { div: ["video-embed", "callout", "social-embed", "se-ig", "se-x", "se-tt", "se-fb"], a: ["lesson-btn"] },
    allowedIframeHostnames: [
      "www.youtube-nocookie.com", "www.youtube.com", "player.vimeo.com",
      "www.loom.com", "fast.wistia.net", "drive.google.com",
      "www.instagram.com", "platform.twitter.com", "www.tiktok.com", "www.facebook.com",
    ],
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https"], iframe: ["https"] },
    allowProtocolRelative: false,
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

/** Intercambia la posición de una fila con su vecina dentro del mismo grupo. */
async function moveRow(table: "courses" | "modules" | "lessons", id: string, dir: -1 | 1, groupCol?: string) {
  await tx(async () => {
        const row = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id) as Record<string, string> | undefined;
        if (!row) return;
        const where = groupCol ? `WHERE ${groupCol} = ?` : "";
        const args = groupCol ? [row[groupCol]] : [];
        const ids = (
          await db.prepare(`SELECT id FROM ${table} ${where} ORDER BY position, id`).all(...args) as { id: string }[]
        ).map((r) => r.id);
        const i = ids.indexOf(id);
        const j = i + dir;
        if (j < 0 || j >= ids.length) return;
        [ids[i], ids[j]] = [ids[j], ids[i]];
        const upd = db.prepare(`UPDATE ${table} SET position = ? WHERE id = ?`);
        for (const [pos, rid] of ids.entries()) await upd.run(pos, rid);
      });
}

async function nextPosition(table: "courses" | "modules" | "lessons" | "cards", groupCol?: "course_id" | "module_id", groupVal?: string) {
  const r = await db
      .prepare(`SELECT COALESCE(MAX(position), -1) + 1 AS p FROM ${table} ${groupCol ? `WHERE ${groupCol} = ?` : ""}`)
      .get(...(groupVal ? [groupVal] : [])) as { p: number };
  return r.p;
}

// ---------- Comunidad ----------

async function updateCommunityImpl(form: FormData) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:updateCommunity", "");
  await db.prepare("UPDATE community SET name = ?, avatar = ?, description = ? WHERE id = 1").run(
        str(form.get("name"), 120) || "Mi comunidad",
        cleanUrl(str(form.get("avatar"))),
        str(form.get("description"), 2000)
      );
  revalidatePath("/", "layout");
}

// ---------- Cursos ----------

async function saveCourseImpl(form: FormData) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:saveCourse", "");
  const id = str(form.get("id"));
  const title = str(form.get("title"), 200);
  if (!title) throw new UserError("El curso necesita un título.");
  let access = ["open", "level", "time", "after", "date", "private"].includes(str(form.get("access"))) ? str(form.get("access")) : "open";
  // «Tras otro curso»: tiene que existir y no puede ser el mismo
  const afterId = str(form.get("after_course"), 64);
  const after = access === "after" && afterId && afterId !== id && await db.prepare("SELECT 1 FROM courses WHERE id = ?").get(afterId) ? afterId : null;
  if (access === "after" && !after) throw new UserError("Elige qué curso hay que terminar antes.");
  if (after && id && (await db.prepare("SELECT after_course FROM courses WHERE id = ?").get(after) as { after_course: string | null }).after_course === id)
    throw new UserError("Ese curso ya pide terminar este: se quedarían los dos cerrados.");
  // «Estreno»: una fecha válida
  const premiereMs = Date.parse(str(form.get("premiere_at"), 40));
  if (access === "date" && Number.isNaN(premiereMs)) throw new UserError("Elige la fecha del estreno.");
  const premiere = access === "date" ? new Date(premiereMs).toISOString() : null;
  if (access === "date" && premiereMs <= Date.now()) access = "open"; // si la fecha ya pasó, queda abierto
  const badge = ["nuevo", "popular", "top", "regalo", "ultimos", "actualizado"].includes(str(form.get("badge"))) ? str(form.get("badge")) : null;
  const bonus = [0, 25, 50, 100, 200].includes(Number(form.get("bonus_coins"))) ? Number(form.get("bonus_coins")) : 0;
  const values = [
    title,
    str(form.get("formal_title"), 200) || null,
    str(form.get("description"), 1000),
    cleanUrl(str(form.get("cover"))),
    form.get("published") === "on" ? 1 : 0,
    access,
    Math.min(9, Math.max(1, Number(form.get("min_level")) || 1)),
    str(form.get("shelf"), 60) || null,
    access === "time" ? Math.min(365, Math.max(1, Math.round(Number(form.get("unlock_days")) || 7))) : 0,
    form.get("sequential") === "on" ? 1 : 0,
    Math.min(4, Math.max(0, Math.round(Number(form.get("difficulty")) || 0))),
    after,
    access === "date" ? premiere : null,
    badge,
    bonus,
  ];
  const card = cardFields(form, title);
  if (id) {
    await tx(async () => {
            await db.prepare(
                      "UPDATE courses SET title = ?, formal_title = ?, description = ?, cover = ?, published = ?, access = ?, min_level = ?, shelf = ?, unlock_days = ?, sequential = ?, difficulty = ?, after_course = ?, premiere_at = ?, badge = ?, bonus_coins = ? WHERE id = ?"
                    ).run(...values, id);
            const exists = await db.prepare("SELECT 1 FROM cards WHERE course_id = ?").get(id);
            if (exists) {
              await db.prepare("UPDATE cards SET name = ?, ability = ?, image = ?, focus = ?, rarity = ?, active = ? WHERE course_id = ?").run(
                          card.name, card.ability, card.image, card.focus, card.rarity, card.active, id
                        );
            } else {
              await db.prepare(
                          "INSERT INTO cards (id, course_id, name, ability, image, focus, rarity, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
                        ).run(newId(), id, card.name, card.ability, card.image, card.focus, card.rarity, card.active);
            }
          });
  } else {
    const courseId = newId();
    await tx(async () => {
            await db.prepare(
                      "INSERT INTO courses (title, formal_title, description, cover, published, access, min_level, shelf, unlock_days, sequential, difficulty, after_course, premiere_at, badge, bonus_coins, id, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
                    ).run(...values, courseId, await nextPosition("courses"));
            await db.prepare("INSERT INTO modules (id, course_id, title, position) VALUES (?, ?, 'Módulo 1', 0)").run(
                      newId(),
                      courseId
                    );
            await db.prepare(
                      "INSERT INTO cards (id, course_id, name, ability, image, focus, rarity, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
                    ).run(newId(), courseId, card.name, card.ability, card.image, card.focus, card.rarity, card.active);
          });
  }
  revalidatePath("/", "layout");
}

const RARITIES = ["comun", "plata", "oro"];

function cardFields(form: FormData, fallbackName: string) {
  const rarity = str(form.get("card_rarity"));
  return {
    name: str(form.get("card_name"), 80) || fallbackName,
    ability: str(form.get("card_ability"), 140),
    image: cleanUrl(str(form.get("card_image"))),
    focus: Math.min(100, Math.max(0, Math.round(Number(form.get("card_focus") ?? 75)))),
    rarity: RARITIES.includes(rarity) ? rarity : "comun",
    active: form.get("card_active") === "off" ? 0 : 1,
  };
}

async function deleteCourseImpl(id: string) {
  const me = await requireAdmin();
  const c = await db.prepare("SELECT title FROM courses WHERE id = ?").get(id) as { title: string } | undefined;
  await db.prepare("DELETE FROM courses WHERE id = ?").run(id);
  if (c) await audit(me.id, "borrar-curso", c.title);
  revalidatePath("/classroom", "layout");
}

async function moveCourseImpl(id: string, dir: -1 | 1) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:moveCourse", id);
  await moveRow("courses", id, dir);
  revalidatePath("/classroom");
}

// ---------- Módulos ----------

async function addModuleImpl(courseId: string, title: string) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:addModule", courseId);
  await db.prepare("INSERT INTO modules (id, course_id, title, position) VALUES (?, ?, ?, ?)").run(
        newId(),
        courseId,
        title.trim().slice(0, 200) || "Nuevo módulo",
        await nextPosition("modules", "course_id", courseId)
      );
  revalidatePath(`/classroom/${courseId}`);
}

async function renameModuleImpl(id: string, title: string) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:renameModule", id);
  const m = await db.prepare("SELECT course_id FROM modules WHERE id = ?").get(id) as { course_id: string } | undefined;
  if (!m) return;
  await db.prepare("UPDATE modules SET title = ? WHERE id = ?").run(title.trim().slice(0, 200) || "Módulo", id);
  revalidatePath(`/classroom/${m.course_id}`);
}

async function deleteModuleImpl(id: string) {
  const me = await requireAdmin();
  const m = await db.prepare("SELECT course_id, title FROM modules WHERE id = ?").get(id) as { course_id: string; title: string } | undefined;
  if (!m) return;
  await db.prepare("DELETE FROM modules WHERE id = ?").run(id);
  await audit(me.id, "borrar-modulo", m.title);
  revalidatePath(`/classroom/${m.course_id}`);
}

async function moveModuleImpl(id: string, dir: -1 | 1) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:moveModule", id);
  const m = await db.prepare("SELECT course_id FROM modules WHERE id = ?").get(id) as { course_id: string } | undefined;
  await moveRow("modules", id, dir, "course_id");
  if (m) revalidatePath(`/classroom/${m.course_id}`);
}

// ---------- Lecciones ----------

async function addLessonImpl(moduleId: string) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:addLesson", moduleId);
  const m = await db.prepare("SELECT course_id FROM modules WHERE id = ?").get(moduleId) as
    | { course_id: string }
    | undefined;
  if (!m) throw new UserError("Módulo no encontrado.");
  const id = newId();
  await db.prepare(
        "INSERT INTO lessons (id, course_id, module_id, title, position, published) VALUES (?, ?, ?, 'Nueva lección', ?, 0)"
      ).run(id, m.course_id, moduleId, await nextPosition("lessons", "module_id", moduleId));
  revalidatePath(`/classroom/${m.course_id}`);
  redirect(`/classroom/${m.course_id}?md=${id}&edit=1`);
}

async function saveLessonImpl(form: FormData) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:saveLesson", "");
  const id = str(form.get("id"));
  const l = await db.prepare("SELECT course_id FROM lessons WHERE id = ?").get(id) as { course_id: string } | undefined;
  if (!l) throw new UserError("Lección no encontrada.");
  await db.prepare("UPDATE lessons SET title = ?, video_url = ?, content = ?, published = ? WHERE id = ?").run(
        str(form.get("title"), 200) || "Sin título",
        cleanUrl(str(form.get("video_url"))),
        cleanHtml(String(form.get("content") ?? "")),
        form.get("published") === "on" ? 1 : 0,
        id
      );
  revalidatePath("/classroom", "layout");
  redirect(`/classroom/${l.course_id}?md=${id}&edit=1`);
}

async function deleteLessonImpl(id: string) {
  const me = await requireAdmin();
  const l = await db.prepare("SELECT course_id, title FROM lessons WHERE id = ?").get(id) as { course_id: string; title: string } | undefined;
  if (!l) return;
  await db.prepare("DELETE FROM lessons WHERE id = ?").run(id);
  await audit(me.id, "borrar-leccion", l.title);
  revalidatePath("/classroom", "layout");
  redirect(`/classroom/${l.course_id}`);
}

async function moveLessonImpl(id: string, dir: -1 | 1) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:moveLesson", id);
  const l = await db.prepare("SELECT course_id FROM lessons WHERE id = ?").get(id) as { course_id: string } | undefined;
  await moveRow("lessons", id, dir, "module_id");
  if (l) revalidatePath(`/classroom/${l.course_id}`);
}

/** Sobres que da un curso al terminarlo, según su dificultad. */
export type CoursePacks = { packs: number; difficulty: string; coins: number } | null;

/** Lo que devuelve completar una lección: el cromo del curso y sus sobres (si lo terminas) y la XP extra si salió dorada. */
export type CompleteResult = { unlock: UnlockResult; golden: number; reward: CoursePacks };

/** 1 de cada 20 lecciones sale dorada para cada persona (fijo: desmarcar y volver a marcar no cambia nada). */
const GOLDEN_EVERY = 20;
const GOLDEN_XP = 5;
function isGolden(userId: string, lessonId: string) {
  let h = 2166136261;
  for (const ch of `${userId}:${lessonId}:oro`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) % GOLDEN_EVERY === 0;
}

export type UnlockResult = {
  unlockedId: string;
  card: { name: string; image: string | null; focus: number; rarity: string; courseTitle: string };
  reward?: CoursePacks;
} | null;

/** Añade o quita una serie de «Mi lista» (vista Cine). Devuelve si queda en la lista. */
async function toggleWatchlistImpl(courseId: string): Promise<boolean> {
  const user = await requireUser();
  if (!await courseVisibleTo(user, courseId)) return false;
  await limit(user, "watchlist");
  const del = await db.prepare("DELETE FROM watchlist WHERE user_id = ? AND course_id = ?").run(user.id, courseId);
  if (!del.changes) await db.prepare("INSERT INTO watchlist (user_id, course_id) VALUES (?, ?)").run(user.id, courseId);
  revalidatePath("/classroom");
  return !del.changes;
}

/** Hay una lección publicada anterior sin hacer en un curso «en orden» (y esta aún no está marcada). */
const ORDER_SQL = `SELECT 1 FROM lessons l JOIN modules m ON m.id = l.module_id JOIN courses c ON c.id = l.course_id
  WHERE l.id = ? AND c.sequential = 1
    AND NOT EXISTS (SELECT 1 FROM lesson_progress p0 WHERE p0.user_id = ? AND p0.lesson_id = l.id)
    AND EXISTS (SELECT 1 FROM lessons l2 JOIN modules m2 ON m2.id = l2.module_id
      WHERE l2.course_id = l.course_id AND l2.published = 1 AND (m2.position, m2.id, l2.position, l2.id) < (m.position, m.id, l.position, l.id)
        AND NOT EXISTS (SELECT 1 FROM lesson_progress p WHERE p.user_id = ? AND p.lesson_id = l2.id))
  LIMIT 1`;

const MARK_SQL =
  "INSERT INTO lesson_progress (user_id, lesson_id, completed_at) VALUES (?, ?, COALESCE((SELECT at FROM lesson_first WHERE user_id = ? AND lesson_id = ?), datetime('now'))) ON CONFLICT DO NOTHING";

/** Si la lección tiene test: cuántas preguntas, la mejor nota del alumno (0 a 1) y si ya está completada. */
const TEST_SQL = `SELECT (SELECT COUNT(*) FROM quiz_questions WHERE lesson_id = ?)::int AS n,
  (SELECT best_score::float / NULLIF(total, 0) FROM quiz_results WHERE user_id = ? AND lesson_id = ?) AS pct,
  EXISTS (SELECT 1 FROM lesson_progress WHERE user_id = ? AND lesson_id = ?) AS done`;

/** `onlyMark`: solo completa (si ya lo estaba, no la desmarca). Es lo que hace el test al aprobarlo. */
async function toggleLessonCompleteImpl(lessonId: string, onlyMark = false): Promise<CompleteResult> {
  const user = await requireUser();
  // Solo lecciones que el usuario puede abrir: si no, se podría conseguir el certificado de un curso cerrado.
  // Lo que no depende de lo anterior va a la vez (cada viaje a la base de datos son ~20 ms).
  const [courseId, , copies, outOfOrder, test] = await Promise.all([
    lessonCourseFor(user, lessonId),
    limit(user, "lesson"),
    copiesOf(lessonId),
    user.role === "admin" ? null : db.prepare(ORDER_SQL).get(lessonId, user.id, user.id),
    db.prepare(TEST_SQL).get(lessonId, user.id, lessonId, user.id, lessonId) as Promise<{ n: number; pct: number | null; done: boolean }>,
  ]);
  if (!courseId) throw new UserError("Esta lección no está disponible.");
  if (test.done && onlyMark === true) return { unlock: null, golden: 0, reward: null };
  // Cursos con lecciones en orden: no se puede marcar una lección si antes hay alguna sin hacer (desmarcar, sí)
  if (outOfOrder) throw new UserError("Este curso va en orden: primero termina la lección anterior.");
  // Lección con test: se completa aprobándolo (así sabemos que la ha visto). Desmarcar, sí se puede.
  if (!test.done && test.n > 0 && !((test.pct ?? 0) >= QUIZ_PASS - 1e-9))
    throw new UserError("Para completar esta lección, aprueba su test (está debajo de la lección).");
  // Marcar es lo normal: se intenta apuntar y, si ya estaba, es que la quiere desmarcar (un viaje en vez de dos)
  // Al volver a marcar una lección ya hecha antes, cuenta la fecha de la primera vez (si no, desmarcar y marcar
  // una lección vieja contaría como «lección de hoy» para misiones, racha y Paúntos de la semana)
  const added = await db.prepare(MARK_SQL).run(user.id, lessonId, user.id, lessonId);
  // Solo completar: si otra pestaña la acaba de marcar, no la desmarcamos
  if (onlyMark === true && !added.changes) return { unlock: null, golden: 0, reward: null };
  const done = !added.changes;
  const passedHere = test.n > 0 && (test.pct ?? 0) >= QUIZ_PASS - 1e-9;
  if (!done) void db.prepare("INSERT INTO lesson_first (user_id, lesson_id) VALUES (?, ?) ON CONFLICT DO NOTHING").run(user.id, lessonId).catch(() => {});
  if (done) await db.prepare("DELETE FROM lesson_progress WHERE user_id = ? AND lesson_id = ?").run(user.id, lessonId);
  // Si la lección está copiada en otro curso que puede abrir, allí también queda hecha (o deshecha)
  const copyCourses: string[] = [];
  for (const c of copies) {
    if ((await lessonCourseFor(user, c.id)) === null) continue;
    if (!done) {
      // La copia también respeta su test (salvo que acabe de aprobar el de esta, que es la misma lección) y el orden de su curso
      const [t, out] = (await Promise.all([
        db.prepare(TEST_SQL).get(c.id, user.id, c.id, user.id, c.id),
        db.prepare(ORDER_SQL).get(c.id, user.id, user.id),
      ])) as [{ n: number; pct: number | null }, unknown];
      if (out && user.role !== "admin") continue;
      if (t.n > 0 && !passedHere && !((t.pct ?? 0) >= QUIZ_PASS - 1e-9)) continue;
    }
    if (done) await db.prepare("DELETE FROM lesson_progress WHERE user_id = ? AND lesson_id = ?").run(user.id, c.id);
    else {
      await db.prepare(MARK_SQL).run(user.id, c.id, user.id, c.id);
      await db.prepare("INSERT INTO lesson_first (user_id, lesson_id) VALUES (?, ?) ON CONFLICT DO NOTHING").run(user.id, c.id);
    }
    if (c.course_id !== courseId && !copyCourses.includes(c.course_id)) copyCourses.push(c.course_id);
  }
  if (done) {
    revalidatePath("/", "layout");
    return { unlock: null, golden: 0, reward: null };
  }
  // Todo lo que da completar una lección es independiente entre sí: va a la vez.
  const [unlocked, reward, , , golden] = await Promise.all([
    unlockCourseCard(user.id, courseId),
    // Además del cromo, sobres para el juego según la dificultad del curso (una sola vez por curso)
    courseReward(user.id, courseId),
    // Los cursos donde estaba la copia también pueden quedar terminados
    Promise.all(copyCourses.map((id) => unlockCourseCard(user.id, id).then(() => courseReward(user.id, id)))),
    // La vuelta al mundo: la primera vez que completa la lección, defiende los países de su equipo
    onLessonDone(user.id, lessonId),
    // Huevo de pascua: algunas lecciones salen doradas (+XP), solo la primera vez.
    isGolden(user.id, lessonId)
      ? db
          .prepare("INSERT INTO rewards (user_id, kind, period, xp) VALUES (?, 'golden', ?, ?) ON CONFLICT DO NOTHING")
          .run(user.id, lessonId, GOLDEN_XP)
          .then((g) => (g.changes ? GOLDEN_XP : 0))
      : 0,
  ]);
  if (unlocked && reward) unlocked.reward = reward;
  revalidatePath("/", "layout");
  return { unlock: unlocked, golden, reward };
}

/** Si acaba de terminar el curso, le da sus sobres (1 a 5 según la dificultad). Solo la primera vez. */
async function courseReward(userId: string, courseId: string): Promise<CoursePacks> {
  const p = await db
      .prepare(
        `SELECT c.difficulty, c.bonus_coins,
         (SELECT COUNT(*) FROM lessons WHERE course_id = c.id AND published = 1) AS total,
         (SELECT COUNT(*) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
            WHERE l.course_id = c.id AND l.published = 1 AND p.user_id = ?) AS done
       FROM courses c WHERE c.id = ?`
      )
      .get(userId, courseId) as { difficulty: number; bonus_coins: number; total: number; done: number } | undefined;
  if (!p || !p.total || p.done < p.total) return null;
  if (await db.prepare("SELECT 1 FROM vm_packs WHERE user_id = ? AND source = 'curso' AND substr(ref, 1, ?) = ? LIMIT 1").get(userId, courseId.length + 1, `${courseId}:`)) return null;
  if (await db.prepare("SELECT 1 FROM coin_ledger WHERE user_id = ? AND kind = 'curso' AND ref = ?").get(userId, `${courseId}:extra`)) return null;
  const d = difficultyOf(p.difficulty, p.total);
  let packs = 0;
  let extra = 0;
  let paid = false;
  await tx(async () => {
        // Otra vez dentro de la fila del alumno: dos clics a la vez (dos lecciones marcadas a la vez) no cobran dos veces
        if (await db.prepare("SELECT 1 FROM vm_packs WHERE user_id = ? AND source = 'curso' AND substr(ref, 1, ?) = ? LIMIT 1").get(userId, courseId.length + 1, `${courseId}:`)) return (paid = true);
        if (await db.prepare("SELECT 1 FROM coin_ledger WHERE user_id = ? AND kind = 'curso' AND ref = ?").get(userId, `${courseId}:extra`)) return (paid = true);
        // Tope semanal de sobres por cursos (salen cursos nuevos cada semana): los que pasen, en monedas
        const week = (await db
          .prepare("SELECT COUNT(*)::int AS n FROM vm_packs WHERE user_id = ? AND source = 'curso' AND created_at::timestamp >= date_trunc('week', now() AT TIME ZONE 'UTC')")
          .get(userId)) as { n: number };
        packs = Math.min(d.packs, Math.max(0, COURSE_PACKS_WEEK - week.n));
        extra = (d.packs - packs) * COURSE_PACK_COINS;
        for (let i = 1; i <= packs; i++) await givePack(userId, "curso", `${courseId}:${i}`);
        if (extra)
          await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'curso', ?, 'Curso terminado (tope de sobres de la semana)') ON CONFLICT DO NOTHING").run(userId, extra, `${courseId}:extra`);
        // Monedas extra que el admin le haya puesto al curso
        if (p.bonus_coins > 0)
          await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'curso', ?, 'Premio por terminar un curso') ON CONFLICT DO NOTHING").run(userId, p.bonus_coins, courseId);
      }, "u:" + userId);
  if (paid) return null;
  return { packs, difficulty: d.name, coins: p.bonus_coins + extra };
}

/** Si el usuario ha completado todas las lecciones publicadas del curso, le da su cromo (una sola vez). */
async function unlockCourseCard(userId: string, courseId: string): Promise<UnlockResult> {
  const p = await db
      .prepare(
        `SELECT
         (SELECT COUNT(*) FROM lessons WHERE course_id = ? AND published = 1) AS total,
         (SELECT COUNT(*) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
            WHERE l.course_id = ? AND l.published = 1 AND p.user_id = ?) AS done`
      )
      .get(courseId, courseId, userId) as { total: number; done: number };
  if (!p.total || p.done < p.total) return null;
  const card = await db
      .prepare(
        `SELECT k.id, k.name, COALESCE(k.image, c.cover) AS image, k.focus, k.rarity, c.title AS courseTitle
       FROM cards k JOIN courses c ON c.id = k.course_id WHERE k.course_id = ? AND k.active = 1`
      )
      .get(courseId) as { id: string; name: string; image: string | null; focus: number; rarity: string; courseTitle: string } | undefined;
  if (!card) return null;
  // Si ya lo tenía (comprado o de un sobre), ahora además es su certificado: acabar el curso es lo que cuenta
  const had = await db.prepare("SELECT id, earned_at FROM user_cards WHERE user_id = ? AND card_id = ?").get(userId, card.id) as
    | { id: string; earned_at: string | null }
    | undefined;
  if (had?.earned_at) return null;
  const unlockedId = had?.id ?? newId();
  if (had) await db.prepare("UPDATE user_cards SET earned_at = datetime('now') WHERE id = ?").run(unlockedId);
  else await db.prepare("INSERT INTO user_cards (id, user_id, card_id, earned_at) VALUES (?, ?, ?, datetime('now'))").run(unlockedId, userId, card.id);
  // Si ya había aprobado todos los tests del curso, sale holográfico desde el principio.
  await tryHoloCard(userId, courseId);
  const { id: _id, ...rest } = card;
  void _id;
  return { unlockedId, card: rest };
}

// ---------- Arrastrar y soltar ----------

/** Recoloca los cursos recibidos (en su nuevo orden) en los huecos que ocupaban. */
async function reorderCoursesImpl(ids: string[]) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:reorderCourses", `${ids.length} cursos`);
  await tx(async () => {
        const all = (await db.prepare("SELECT id FROM courses ORDER BY position, id").all() as { id: string }[]).map((r) => r.id);
        const moved = new Set(ids);
        const slots = all.map((id, i) => (moved.has(id) ? i : -1)).filter((i) => i >= 0);
        if (slots.length !== ids.length) throw new UserError("La lista de cursos ha cambiado, recarga la página.");
        slots.forEach((slot, k) => (all[slot] = ids[k]));
        const upd = db.prepare("UPDATE courses SET position = ? WHERE id = ?");
        for (const [pos, id] of all.entries()) await upd.run(pos, id);
      });
  revalidatePath("/classroom");
}

/** Guarda el orden completo del índice de un curso: módulos y lecciones (también entre módulos). */
async function reorderCourseTreeImpl(courseId: string, layout: { moduleId: string; lessonIds: string[] }[]) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:reorderCourseTree", courseId);
  await tx(async () => {
        const modIds = new Set(
          (await db.prepare("SELECT id FROM modules WHERE course_id = ?").all(courseId) as { id: string }[]).map((r) => r.id)
        );
        const lessonIds = new Set(
          (await db.prepare("SELECT id FROM lessons WHERE course_id = ?").all(courseId) as { id: string }[]).map((r) => r.id)
        );
        const updMod = db.prepare("UPDATE modules SET position = ? WHERE id = ? AND course_id = ?");
        const updLesson = db.prepare("UPDATE lessons SET module_id = ?, position = ? WHERE id = ? AND course_id = ?");
        for (const [mi, m] of layout.entries()) {
          if (!modIds.has(m.moduleId)) throw new UserError("Módulo no válido.");
          await updMod.run(mi, m.moduleId, courseId);
          for (const [li, lid] of m.lessonIds.entries()) {
            if (!lessonIds.has(lid)) throw new UserError("Lección no válida.");
            await updLesson.run(m.moduleId, li, lid, courseId);
          }
        }
      });
  revalidatePath(`/classroom/${courseId}`);
}

// ---------- Edición directa (autoguardado) ----------

async function patchLessonImpl(
  id: string,
  patch: { title?: string; video_url?: string | null; content?: string; published?: boolean }
) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:patchLesson", id);
  const l = await db.prepare("SELECT course_id FROM lessons WHERE id = ?").get(id) as { course_id: string } | undefined;
  if (!l) throw new UserError("Lección no encontrada.");
  if (patch.title !== undefined) {
    await db.prepare("UPDATE lessons SET title = ? WHERE id = ?").run(patch.title.trim().slice(0, 200) || "Sin título", id);
  }
  if (patch.video_url !== undefined) {
    await db.prepare("UPDATE lessons SET video_url = ? WHERE id = ?").run(cleanUrl((patch.video_url ?? "").trim()), id);
  }
  if (patch.content !== undefined) {
    await db.prepare("UPDATE lessons SET content = ? WHERE id = ?").run(cleanHtml(patch.content), id);
  }
  if (patch.published !== undefined) {
    await db.prepare("UPDATE lessons SET published = ? WHERE id = ?").run(patch.published ? 1 : 0, id);
  }
  revalidatePath(`/classroom/${l.course_id}`);
  revalidatePath("/classroom");
}

// ---------- Cromos especiales ----------

async function saveSpecialCardImpl(form: FormData) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:saveSpecialCard", "");
  const id = str(form.get("id"));
  const name = str(form.get("card_name"), 80);
  if (!name) throw new UserError("El cromo necesita un nombre.");
  const f = cardFields(form, name);
  const description = str(form.get("description"), 300);
  if (id) {
    await db.prepare(
            "UPDATE cards SET name = ?, description = ?, image = ?, focus = ?, rarity = ?, active = ? WHERE id = ? AND course_id IS NULL"
          ).run(f.name, description, f.image, f.focus, f.rarity, f.active, id);
  } else {
    await db.prepare(
            "INSERT INTO cards (id, name, description, image, focus, rarity, active, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
          ).run(newId(), f.name, description, f.image, f.focus, f.rarity, f.active, await nextPosition("cards"));
  }
  revalidatePath("/album", "layout");
}

async function deleteSpecialCardImpl(id: string) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:deleteSpecialCard", id);
  await db.prepare("DELETE FROM cards WHERE id = ? AND course_id IS NULL").run(id);
  revalidatePath("/album", "layout");
}

/** Entrega un cromo (especial o de curso) a un miembro por su email. */
async function awardCardImpl(cardId: string, email: string): Promise<string> {
  const me = await requireAdmin();
  await audit(me.id, "regalar-cromo", `${cardId} → ${String(email).slice(0, 120)}`);
  const user = await db.prepare("SELECT id, name FROM users WHERE email = ?").get(email.trim().toLowerCase()) as
    | { id: string; name: string }
    | undefined;
  if (!user) throw new UserError("No hay ningún miembro con ese email.");
  if (!await db.prepare("SELECT 1 FROM cards WHERE id = ?").get(cardId)) throw new UserError("Cromo no encontrado.");
  if (await db.prepare("SELECT 1 FROM user_cards WHERE user_id = ? AND card_id = ?").get(user.id, cardId)) {
    return `${user.name} ya tenía este cromo.`;
  }
  // Un personaje de curso regalado por el admin cuenta como curso hecho (su certificado)
  await db.prepare(
        "INSERT INTO user_cards (id, user_id, card_id, earned_at) VALUES (?, ?, ?, CASE WHEN (SELECT course_id FROM cards WHERE id = ?) IS NOT NULL THEN datetime('now') END)"
      ).run(newId(), user.id, cardId, cardId);
  revalidatePath("/album", "layout");
  return `¡Personaje entregado a ${user.name}!`;
}

// ---------- Acciones públicas (los errores esperados vuelven como valor, ver errors.ts) ----------

export async function updateCommunity(...args: Parameters<typeof updateCommunityImpl>) {
  return guard(updateCommunityImpl, args);
}
export async function saveCourse(...args: Parameters<typeof saveCourseImpl>) {
  return guard(saveCourseImpl, args);
}
export async function deleteCourse(...args: Parameters<typeof deleteCourseImpl>) {
  return guard(deleteCourseImpl, args);
}
export async function moveCourse(...args: Parameters<typeof moveCourseImpl>) {
  return guard(moveCourseImpl, args);
}
export async function addModule(...args: Parameters<typeof addModuleImpl>) {
  return guard(addModuleImpl, args);
}
export async function renameModule(...args: Parameters<typeof renameModuleImpl>) {
  return guard(renameModuleImpl, args);
}
export async function deleteModule(...args: Parameters<typeof deleteModuleImpl>) {
  return guard(deleteModuleImpl, args);
}
export async function moveModule(...args: Parameters<typeof moveModuleImpl>) {
  return guard(moveModuleImpl, args);
}
export async function addLesson(...args: Parameters<typeof addLessonImpl>) {
  return guard(addLessonImpl, args);
}
export async function saveLesson(...args: Parameters<typeof saveLessonImpl>) {
  return guard(saveLessonImpl, args);
}
export async function deleteLesson(...args: Parameters<typeof deleteLessonImpl>) {
  return guard(deleteLessonImpl, args);
}
export async function moveLesson(...args: Parameters<typeof moveLessonImpl>) {
  return guard(moveLessonImpl, args);
}
export async function toggleWatchlist(...args: Parameters<typeof toggleWatchlistImpl>) {
  return guard(toggleWatchlistImpl, args);
}
/** La completa sin desmarcar nunca (al aprobar el test). Comprueba igual que el test está aprobado. */
export async function completeLesson(lessonId: string) {
  return guard(toggleLessonCompleteImpl, [lessonId, true]);
}
export async function toggleLessonComplete(...args: Parameters<typeof toggleLessonCompleteImpl>) {
  return guard(toggleLessonCompleteImpl, args);
}
export async function reorderCourses(...args: Parameters<typeof reorderCoursesImpl>) {
  return guard(reorderCoursesImpl, args);
}
export async function reorderCourseTree(...args: Parameters<typeof reorderCourseTreeImpl>) {
  return guard(reorderCourseTreeImpl, args);
}
export async function patchLesson(...args: Parameters<typeof patchLessonImpl>) {
  return guard(patchLessonImpl, args);
}
export async function saveSpecialCard(...args: Parameters<typeof saveSpecialCardImpl>) {
  return guard(saveSpecialCardImpl, args);
}
export async function deleteSpecialCard(...args: Parameters<typeof deleteSpecialCardImpl>) {
  return guard(deleteSpecialCardImpl, args);
}
export async function awardCard(...args: Parameters<typeof awardCardImpl>) {
  return guard(awardCardImpl, args);
}
