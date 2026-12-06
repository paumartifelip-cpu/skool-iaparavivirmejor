import { redirect } from "next/navigation";

/** El pasaporte ya no existe: el propio mapa enseña lo conquistado. */
export default function Page() {
  redirect("/juego");
}
