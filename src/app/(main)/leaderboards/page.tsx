import { redirect } from "next/navigation";

/** Las clasificaciones ahora son las Divisiones (cada semana) y la Temporada. */
export default function LeaderboardsPage() {
  redirect("/juego/division");
}
