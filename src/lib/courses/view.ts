import "server-only";
import { cookies } from "next/headers";
import { formalTitle } from "@/lib/core/text";

export type CourseView = "ilustrada" | "clasica" | "cine" | "mosaico";
export const VIEW_COOKIE = "vista";

/** Vista de los cursos elegida por cada persona (se recuerda en una cookie). Si no ha elegido, cine. */
export async function getCourseView(): Promise<CourseView> {
  const v = (await cookies()).get(VIEW_COOKIE)?.value;
  return v === "clasica" || v === "ilustrada" || v === "mosaico" ? v : "cine";
}

/** Título que se muestra según la vista. */
export function courseTitle(c: { title: string; formal_title: string | null }, view: CourseView) {
  return view === "clasica" ? c.formal_title || formalTitle(c.title) : c.title;
}
