import PathLocked from "@/components/game/PathLocked";
import { learnedOf, pathGate } from "@/lib/game-path";
import VmCities from "@/components/vm/VmCities";
import VmNav from "@/components/vm/VmNav";
import { requireUser } from "@/lib/auth";
import { balanceOf } from "@/lib/coins";
import { ensureMember, unlocksOf } from "@/lib/vm";
import { cityView } from "@/lib/vm-cities";

export const metadata = { title: "Ciudades" };

/** Ciudades: cuando tu equipo conquista un país, compras ciudades en él y te dan ventajas. */
export default async function CiudadPage({ searchParams }: PageProps<"/juego/ciudad">) {
  const user = await requireUser();
  const gate = pathGate(user, "ciudades");
  if (gate) return <PathLocked step={gate} lessons={learnedOf(user.id).lessons} />;
  const team = ensureMember(user);
  const open = unlocksOf(user);
  const coins = balanceOf(user.id);
  const view = cityView(user.id);
  const pais = (await searchParams).pais;
  return (
    <div className="space-y-8">
      <VmNav current="ciudades" team={team} coins={coins} shop={open.tienda} cards={open.personajes} />
      <div>
        <h1 className="text-[40px] font-semibold leading-none tracking-[-0.04em] sm:text-[48px]">Ciudades</h1>
        <p className="mt-3 max-w-[680px] text-[17px] text-white/65">
          Cuando conquistáis un país, ya puedes comprar diferentes ciudades de ese país, y cada una te da una ventaja. Funcionan mientras el país sea de tu equipo: si os lo quitan, quedan ocupadas hasta que lo recuperéis.
        </p>
      </div>
      <VmCities view={view} coins={coins} focus={typeof pais === "string" ? pais : undefined} locked={!view.countries.length && !view.occupied.length} />
    </div>
  );
}
