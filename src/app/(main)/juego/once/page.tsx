import { redirect } from "next/navigation";

/** «Mi Once» ahora es «Tu Equipo». */
export default function OncePage() {
  redirect("/juego/equipo");
}
