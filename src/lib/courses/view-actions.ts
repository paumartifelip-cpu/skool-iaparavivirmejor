"use server";

import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth/auth";

/** Guarda la vista de cursos elegida (cine, ilustrada o máster) durante un año. */
export async function setCourseView(view: string) {
  (await cookies()).set("vista", ["ilustrada", "clasica"].includes(view) ? view : "cine", {
    path: "/",
    maxAge: 365 * 86400,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}

/** Activa o desactiva el «Modo estudio» (solo escuela en vista Máster, sin juego ni cromos). */
export async function setStudyMode(on: boolean) {
  await requireUser();
  const jar = await cookies();
  if (on) {
    jar.set("modo_estudio", "1", {
      path: "/",
      maxAge: 365 * 86400,
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });
  } else {
    jar.delete("modo_estudio");
  }
}
