import PathLocked from "@/components/game/PathLocked";
import { pathGate } from "@/lib/game/game-path";
import VmCities from "@/components/vm/VmCities";
import { requireUser } from "@/lib/auth/auth";
import { balanceOf } from "@/lib/rewards/coins";
import { cityView } from "@/lib/game/vm-cities";

export const metadata = { title: "Ciudades" };

/** Ciudades: cuando tu equipo conquista un país, compras ciudades en él y te dan ventajas. */
export default async function CiudadPage({ searchParams }: PageProps<"/juego/ciudad">) {
  const user = await requireUser();
  const gate = await pathGate(user, "ciudades");
  if (gate) return <PathLocked step={gate} />;
  const coins = await balanceOf(user.id);
  const view = await cityView(user.id);
  const pais = (await searchParams).pais;
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[40px] font-semibold leading-none tracking-[-0.04em] sm:text-[48px]">Ciudades</h1>
        <p className="mt-3 max-w-[680px] text-[17px] text-white/65">
          Cuando tu equipo conquista un país, puedes comprar sus ciudades. Cada ciudad te da monedas todos los días mientras el país sea vuestro: si os lo quitan, queda ocupada hasta que lo recuperéis.
        </p>
      </div>
      <VmCities view={view} coins={coins} focus={typeof pais === "string" ? pais : undefined} locked={!view.countries.length && !view.occupied.length} />
    </div>
  );
}
