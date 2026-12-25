import ObjetivosView from "@/components/game/objetivos/ObjetivosView";
import { objetivosOf } from "@/lib/game/objetivos-data";

export const metadata = { title: "Objetivos" };

export default async function ObjetivosPage() {
  return <ObjetivosView o={await objetivosOf()} />;
}
