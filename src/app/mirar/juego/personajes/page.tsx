import VmCards from "@/components/vm/VmCards";
import { personajes } from "@/lib/mirar/datos";

export default async function Page() {
  return <VmCards {...await personajes()} />;
}
