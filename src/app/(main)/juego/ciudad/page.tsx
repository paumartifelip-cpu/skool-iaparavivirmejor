import { redirect } from "next/navigation";

/** Las ciudades se quitaron del juego: quien tenga el enlace guardado va al mapa. */
export default function CiudadPage() {
  redirect("/juego");
}
