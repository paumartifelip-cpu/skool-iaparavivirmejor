"use server";

import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { STUDY_COOKIE, type ViewMode } from "@/lib/courses/view";

/** Guarda la vista de cursos elegida (ilustrada, cine o máster) durante un año. */
export async function setCourseView(view: string) {
  (await cookies()).set("vista", ["cine", "clasica"].includes(view) ? view : "ilustrada", {
    path: "/",
    maxAge: 365 * 86400,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}

/** Guarda Aventura o Master en la cuenta (para todos sus dispositivos) y en este navegador. */
async function saveViewMode(mode: ViewMode, userId: string) {
  (await cookies()).set(STUDY_COOKIE, mode === "master" ? "1" : "0", {
    path: "/",
    maxAge: 365 * 86400,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  await db.prepare("UPDATE users SET view_mode = ? WHERE id = ?").run(mode, userId);
}

/** Cambia entre Aventura y Master desde el menú de la foto (Master = solo escuela, sin juego ni cromos). */
export async function setStudyMode(on: boolean) {
  const user = await requireUser();
  await saveViewMode(on ? "master" : "aventura", user.id);
}

/** La elección de la pantalla de bienvenida: la guarda y dice adónde entrar (Aventura al juego, Master a los cursos). */
export async function chooseViewMode(mode: string): Promise<string> {
  const user = await requireUser();
  const m: ViewMode = mode === "master" ? "master" : "aventura";
  await saveViewMode(m, user.id);
  // Quien acaba de llegar empieza el recorrido por la primera pestaña, la Comunidad
  if ((user.tour_step ?? 99) < 99) return "/community";
  return m === "master" ? "/classroom" : "/juego";
}

/** Este navegador aún no lo sabía pero la cuenta sí: lo copia a la cookie sin que se note. */
export async function syncViewMode() {
  const user = await requireUser();
  const row = (await db.prepare("SELECT view_mode FROM users WHERE id = ?").get(user.id)) as { view_mode: string | null } | undefined;
  if (row?.view_mode === "master" || row?.view_mode === "aventura") await saveViewMode(row.view_mode, user.id);
}
