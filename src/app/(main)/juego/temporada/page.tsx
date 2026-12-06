import { redirect } from "next/navigation";

/** La temporada ya no es una barra aparte: lo que se compite está en La Liga. */
export default function TemporadaPage() {
  redirect("/juego/division");
}
