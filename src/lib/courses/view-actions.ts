"use server";

import { cookies } from "next/headers";

/** Guarda la vista de cursos elegida (cine, ilustrada, clásica o mosaico) durante un año. */
export async function setCourseView(view: string) {
  (await cookies()).set("vista", ["ilustrada", "clasica", "mosaico"].includes(view) ? view : "cine", {
    path: "/",
    maxAge: 365 * 86400,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}
