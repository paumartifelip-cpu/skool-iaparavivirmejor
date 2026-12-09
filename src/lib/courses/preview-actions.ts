"use server";

import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { getCourseTree } from "@/lib/courses/queries";

/** Para la ventana de un curso: sus bloques (con cuántas lecciones tiene cada uno), para ver de qué va antes de entrar. */
export async function courseOutline(courseId: string): Promise<{ title: string; lessons: number; titles: string[] }[]> {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const c = (await db.prepare("SELECT access, published FROM courses WHERE id = ?").get(courseId)) as { access: string; published: number } | undefined;
  if (!c || (!isAdmin && (c.access === "private" || !c.published))) return [];
  const tree = await getCourseTree(courseId, isAdmin);
  return tree.filter((m) => m.lessons.length).map((m) => ({ title: m.title, lessons: m.lessons.length, titles: m.lessons.map((l) => l.title) }));
}
