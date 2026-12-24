import type { Metadata } from "next";
import { PRIZES } from "@/lib/ruleta/prizes";
import { OFFICIAL_URL } from "@/lib/core/site-url";
import Ruleta from "./Ruleta";

export const metadata: Metadata = {
  title: "La ruleta de premios de Pau",
  description: "Dinos si ya estás en la academia y descubre tu ruleta.",
  // Hasta que tenga premios, que no salga en Google
  robots: { index: false, follow: false },
};

/** ruleta.paumartifelip.com (next.config.ts manda aquí la portada de ese subdominio). «?prueba=1»: girar sin guardar nada. */
export default async function RuletaPage({ searchParams }: { searchParams: Promise<{ prueba?: string }> }) {
  const { prueba } = await searchParams;
  return <Ruleta prizes={PRIZES} test={prueba === "1"} school={OFFICIAL_URL} />;
}
