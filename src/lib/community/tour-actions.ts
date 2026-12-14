"use server";

import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";

/** Recorrido por la escuela: 0 sin empezar, 1…n pestañas, 99 hecho. */
const TOUR_DONE = 99;

/** Guarda por qué paso del recorrido va el alumno (para seguir donde lo dejó si cierra o cambia de móvil). */
export async function saveTourStep(step: number) {
  const user = await requireUser();
  const n = Math.round(Number(step));
  if (!Number.isFinite(n) || n < 0 || n > TOUR_DONE) return;
  await db.prepare("UPDATE users SET tour_step = ? WHERE id = ?").run(n, user.id);
}

/** «Ver el recorrido otra vez» desde el menú de la foto. */
export async function restartTour() {
  const user = await requireUser();
  await db.prepare("UPDATE users SET tour_step = 0 WHERE id = ?").run(user.id);
}
