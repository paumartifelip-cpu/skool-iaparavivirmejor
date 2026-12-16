import "server-only";
import { db } from "@/lib/core/db";
import { formalTitle } from "@/lib/core/text";
import { shelfRank } from "@/lib/courses/phases";

/**
 * Cómo está montada la escuela, para el recorrido de bienvenida: los apartados (la «fila» de cada curso)
 * en el orden de la escuela, con sus cursos. Sale de la base de datos: si Pau añade un curso o un apartado
 * nuevo al recorrido principal, el recorrido lo enseña solo. Los Lunes, la Biblioteca y las Apps van aparte, como extras.
 */
export type TourCourse = { num: number | null; title: string; description: string };
export type TourShelf = { name: string; courses: TourCourse[] };
export type TourMap = { main: TourShelf[]; extras: TourShelf[]; /** La primera lección de la escuela: a donde lleva el final del recorrido. */ first: string };

const EXTRAS = new Set(["Lunes de Skool", "Biblioteca", "Apps"]);

export async function tourMap(isAdmin: boolean): Promise<TourMap> {
  const [rows, first] = (await Promise.all([
    db
    .prepare(
      "SELECT title, description, shelf, access FROM courses WHERE published = 1 ORDER BY position, created_at",
    )
    .all(),
    db
      .prepare(
        `SELECT l.id, l.course_id FROM lessons l JOIN courses c ON c.id = l.course_id JOIN modules m ON m.id = l.module_id
         WHERE l.published = 1 AND c.published = 1 AND c.access = 'open' ORDER BY c.position, c.created_at, m.position, m.id, l.position, l.id LIMIT 1`,
      )
      .get(),
  ])) as [{ title: string; description: string; shelf: string | null; access: string }[], { id: string; course_id: string } | undefined];
  const shelves = new Map<string, TourCourse[]>();
  for (const r of rows) {
    if (!isAdmin && r.access === "private") continue;
    const name = r.shelf?.trim() || "Biblioteca";
    const m = r.title.match(/^\s*(\d+)\s*[-–—.:)]/);
    const num = m ? Number(m[1]) : /empieza aqu/i.test(r.title) ? 0 : null;
    if (!shelves.has(name)) shelves.set(name, []);
    shelves.get(name)!.push({ num, title: formalTitle(r.title), description: r.description });
  }
  // En el mismo orden que la vista Ilustrada (phases.ts)
  const all = [...shelves].map(([name, courses]) => ({ name, courses })).sort((a, b) => shelfRank(a.name) - shelfRank(b.name));
  const main = all.filter((s) => !EXTRAS.has(s.name));
  return { first: first ? `/classroom/${first.course_id}?md=${first.id}` : "/classroom", main, extras: all.filter((s) => EXTRAS.has(s.name)) };
}
