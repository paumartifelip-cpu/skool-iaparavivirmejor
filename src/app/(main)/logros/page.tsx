import { redirect } from "next/navigation";

/** Los logros ahora viven dentro de Objetivos. */
export default function LogrosPage() {
  redirect("/juego/objetivos/logros");
}
