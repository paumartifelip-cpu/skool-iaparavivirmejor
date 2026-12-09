"use server";

import { cookies } from "next/headers";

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
