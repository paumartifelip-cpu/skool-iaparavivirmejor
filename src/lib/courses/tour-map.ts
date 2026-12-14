import "server-only";
import { db } from "@/lib/core/db";
import { formalTitle } from "@/lib/core/text";

/**
 * Cómo está montada la escuela, para el recorrido de bienvenida: los apartados (la «fila» de cada curso)
 * en el orden de la escuela, con sus cursos. Sale de la base de datos: si Pau añade un curso o un apartado
 * nuevo al recorrido principal, el recorrido lo enseña solo. Biblioteca y Apps van aparte, como extras.
 */
export type TourCourse = { num: number | null; title: string; description: string };
export type TourShelf = { name: string; courses: TourCourse[] };
export type TourMap = { main: TourShelf[]; extras: TourShelf[] };

const EXTRAS = new Set(["Biblioteca", "Apps"]);

export async function tourMap(isAdmin: boolean): Promise<TourMap> {
  const rows = (await db
    .prepare(
      "SELECT title, description, shelf, access FROM courses WHERE published = 1 ORDER BY position, created_at",
    )
    .all()) as { title: string; description: string; shelf: string | null; access: string }[];
  const shelves = new Map<string, TourCourse[]>();
  for (const r of rows) {
    if (!isAdmin && r.access === "private") continue;
    const name = r.shelf?.trim() || "Biblioteca";
    const m = r.title.match(/^\s*(\d+)\s*[-–—.:)]/);
    const num = m ? Number(m[1]) : /empieza aqu/i.test(r.title) ? 0 : null;
    if (!shelves.has(name)) shelves.set(name, []);
    shelves.get(name)!.push({ num, title: formalTitle(r.title), description: r.description });
  }
  const all = [...shelves].map(([name, courses]) => ({ name, courses }));
  const main = all.filter((s) => !EXTRAS.has(s.name));
  // Como en la vista Ilustrada: primero los directos de cada lunes (Bloque 00), luego El camino; el resto, en el orden de la escuela
  const rank = (s: TourShelf) => (s.name === "Lunes de Skool" ? 0 : s.name === "El camino" ? 1 : 2);
  main.sort((a, b) => rank(a) - rank(b));
  return { main, extras: all.filter((s) => EXTRAS.has(s.name)) };
}
