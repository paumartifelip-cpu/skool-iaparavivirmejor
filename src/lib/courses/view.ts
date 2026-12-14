import "server-only";
import { cookies } from "next/headers";
import { formalTitle } from "@/lib/core/text";
import { masterCourseTitle } from "@/lib/courses/master";

export type CourseView = "ilustrada" | "clasica" | "cine";
export const VIEW_COOKIE = "vista";
export const STUDY_COOKIE = "modo_estudio";

/** Vista de los cursos elegida por cada persona (se recuerda en una cookie). Si no ha elegido, ilustrada. */
export async function getCourseView(): Promise<CourseView> {
  const v = (await cookies()).get(VIEW_COOKIE)?.value;
  return v === "clasica" || v === "cine" ? v : "ilustrada";
}

/** Las dos formas de ver la escuela: Aventura (con juego, personajes y cromos) y Master (solo estudio). */
export type ViewMode = "aventura" | "master";

/** Master: solo escuela (vista Máster, comunidad, calendario y miembros), sin juego ni cromos. */
export async function isStudyMode(): Promise<boolean> {
  return (await cookies()).get(STUDY_COOKIE)?.value === "1";
}

/** Lo elegido en este navegador («1» Master, «0» Aventura); null si aquí todavía no consta. */
export async function viewModeCookie(): Promise<ViewMode | null> {
  const v = (await cookies()).get(STUDY_COOKIE)?.value;
  return v === "1" ? "master" : v === "0" ? "aventura" : null;
}

/** Título que se muestra según la vista («clasica» es la vista Máster: título del plan de estudios). */
export function courseTitle(c: { id: string; title: string; formal_title: string | null }, view: CourseView) {
  return view === "clasica" ? masterCourseTitle(c.id) || c.formal_title || formalTitle(c.title) : c.title;
}
