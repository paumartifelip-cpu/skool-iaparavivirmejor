import { redirect } from "next/navigation";
import AnimPreview from "@/components/vm/conquest/AnimPreview";
import { requireUser } from "@/lib/auth/auth";
import { CUSTOM_THEMES } from "@/lib/game/conquest-themes";
import { isTeam } from "@/lib/game/vm-rules";

export const metadata = { title: "Animaciones del juego" };

/** Solo administradores: probar la celebración de cada país conquistado y las monedas que vuelan al contador. */
export default async function AnimacionesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const admin = await requireUser();
  if (admin.role !== "admin") redirect("/juego");
  const sp = await searchParams;
  const pais = typeof sp.pais === "string" ? sp.pais.toUpperCase() : null;
  const equipo = isTeam(sp.equipo) ? sp.equipo : "azul";
  return <AnimPreview custom={CUSTOM_THEMES} start={pais} team={equipo} />;
}
