"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/audit";
import { requireAdmin } from "@/lib/auth/auth";
import { db, newId, tx } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";
import { keyOf, linksInbox, setSkipped } from "@/lib/courses/inbox";
import { toEmbed } from "@/lib/courses/video";

type Item = { url: string; title: string; moduleId: string; first: boolean; at: number | null };
export type Hung = { id: string; courseId: string; course: string; title: string };

async function readVideoLinksImpl(raw: string) {
  await requireAdmin();
  return await linksInbox(String(raw ?? ""));
}

/** Cuelga varios vídeos de golpe: o entran todos o ninguno. */
async function publishVideosImpl(items: Item[], published: boolean): Promise<Hung[]> {
  const admin = await requireAdmin();
  if (!Array.isArray(items) || !items.length) throw new UserError("Marca al menos un vídeo.");
  if (items.length > 50) throw new UserError("Como mucho 50 vídeos de una vez.");
  const clean = items.map((i) => ({
    url: String(i.url ?? "").trim(),
    title: String(i.title ?? "").replace(/\s+/g, " ").trim().slice(0, 200),
    moduleId: String(i.moduleId ?? ""),
    first: i.first === true,
    at: typeof i.at === "number" ? i.at : null,
  }));
  for (const i of clean) {
    if (!i.title) throw new UserError("Falta el título de un vídeo.");
    if (!/^https?:\/\//i.test(i.url) || !toEmbed(i.url)) throw new UserError(`El enlace de «${i.title}» no es de un vídeo que se pueda ver aquí.`);
    if (!i.moduleId) throw new UserError(`Elige el curso de «${i.title}».`);
  }
  const hung = await tx(async () => {
    const out: Hung[] = [];
    const groups = new Map<string, typeof clean>();
    for (const i of clean) groups.set(`${i.moduleId} ${i.first}`, [...(groups.get(`${i.moduleId} ${i.first}`) ?? []), i]);
    for (const list of groups.values()) {
      const { moduleId, first } = list[0];
      const m = (await db.prepare("SELECT m.course_id, c.title FROM modules m JOIN courses c ON c.id = m.course_id WHERE m.id = ?").get(moduleId)) as { course_id: string; title: string } | undefined;
      if (!m) throw new UserError("Uno de los cursos elegidos ya no existe. Recarga la página.");
      const there = new Set(((await db.prepare("SELECT video_url FROM lessons WHERE module_id = ? AND video_url IS NOT NULL").all(moduleId)) as { video_url: string }[]).map((r) => keyOf(r.video_url)));
      // Los del canal, por fecha: al final va el más nuevo el último; al principio, el más nuevo el primero. Los pegados, en su orden
      if (list.every((i) => i.at)) list.sort((a, b) => (first ? b.at! - a.at! : a.at! - b.at!));
      if (first) await db.prepare("UPDATE lessons SET position = position + ? WHERE module_id = ?").run(list.length, moduleId);
      const start = first ? 0 : ((await db.prepare("SELECT COALESCE(MAX(position), -1) + 1 AS p FROM lessons WHERE module_id = ?").get(moduleId)) as { p: number }).p;
      for (const [k, i] of list.entries()) {
        const key = keyOf(i.url);
        if (there.has(key)) throw new UserError(`«${i.title}» ya está en ${m.title}. Quítale la marca o elige otro curso.`);
        there.add(key);
        const id = newId();
        await db.prepare("INSERT INTO lessons (id, course_id, module_id, title, position, video_url, published) VALUES (?, ?, ?, ?, ?, ?, ?)").run(id, m.course_id, moduleId, i.title, Number(start) + k, i.url, published === false ? 0 : 1);
        out.push({ id, courseId: m.course_id, course: m.title, title: i.title });
      }
    }
    return out;
  }, "colgar");
  await audit(admin.id, "colgar-videos", hung.map((h) => `${h.title} → ${h.course}`).join(" · ").slice(0, 500));
  revalidatePath("/classroom", "layout");
  revalidatePath("/inicio");
  return hung;
}

/** Deshacer: quita lo que se acaba de colgar (solo de la última hora y si nadie lo ha hecho todavía). */
async function removeHungVideosImpl(ids: string[]) {
  const admin = await requireAdmin();
  const list = (Array.isArray(ids) ? ids : []).filter((x) => typeof x === "string").slice(0, 50);
  let n = 0;
  for (const id of list)
    n += Number(
      (
        await db
          .prepare(
            `DELETE FROM lessons WHERE id = ? AND created_at >= datetime('now', '-1 hour')
             AND NOT EXISTS (SELECT 1 FROM lesson_progress p WHERE p.lesson_id = lessons.id) AND NOT EXISTS (SELECT 1 FROM quiz_questions q WHERE q.lesson_id = lessons.id)`,
          )
          .run(id)
      ).changes,
    );
  await audit(admin.id, "deshacer-colgar", `${n} de ${list.length}`);
  revalidatePath("/classroom", "layout");
  if (n < list.length) throw new UserError(n ? `Se han quitado ${n} de ${list.length}. Los demás ya los ha hecho algún alumno: quítalos desde el curso.` : "Ya no se puede deshacer desde aquí: quítalo desde el curso.");
  return n;
}

/** «No lo cuelgo»: ese vídeo deja de salir en la lista (se puede recuperar). */
async function setVideoSkippedImpl(id: string, on: boolean) {
  await requireAdmin();
  if (!/^[\w-]{11}$/.test(String(id))) throw new UserError("Vídeo no válido.");
  await setSkipped(id, !!on);
  return true;
}

export async function readVideoLinks(...a: Parameters<typeof readVideoLinksImpl>) {
  return guard(readVideoLinksImpl, a);
}
export async function publishVideos(...a: Parameters<typeof publishVideosImpl>) {
  return guard(publishVideosImpl, a);
}
export async function removeHungVideos(...a: Parameters<typeof removeHungVideosImpl>) {
  return guard(removeHungVideosImpl, a);
}
export async function setVideoSkipped(...a: Parameters<typeof setVideoSkippedImpl>) {
  return guard(setVideoSkippedImpl, a);
}
