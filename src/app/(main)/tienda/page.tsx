import { redirect } from "next/navigation";

/** Solo hay una tienda: la del juego. */
export default function TiendaPage() {
  redirect("/juego/tienda");
}
