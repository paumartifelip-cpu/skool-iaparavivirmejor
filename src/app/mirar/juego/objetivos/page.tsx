import ObjetivosView from "@/components/game/objetivos/ObjetivosView";
import { objetivos } from "@/lib/mirar/datos";

export default function Page() {
  return <ObjetivosView o={objetivos()} />;
}
