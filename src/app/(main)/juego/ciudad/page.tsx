import CityPanel from "@/components/game/CityPanel";
import GameScreen from "@/components/game/GameScreen";
import Locked from "@/components/game/Locked";
import { requireUser } from "@/lib/auth";
import { cityOf } from "@/lib/city";
import { balanceOf } from "@/lib/coins";
import { features } from "@/lib/game-features";
import { seasonAt } from "@/lib/game-rules";

export const metadata = { title: "Tu ciudad" };

export default async function CiudadPage() {
  const user = await requireUser();
  const F = features(user);
  const steps: [string, string][] = [
    ["Construye edificios", "Cada uno cuesta monedas: 150, 400 y 900 por nivel."],
    ["Cada uno te da un poder", "Más producción, cofre más rápido, dados extra y repetir tirada."],
    ["Empieza de cero cada temporada", "Tus cromos se quedan; la ciudad se vuelve a construir."],
  ];
  return (
    <GameScreen eyebrow="Construye" title="Tu ciudad" steps={steps}>
      {F.ciudad.open ? <CityPanel city={cityOf(user.id)} balance={balanceOf(user.id)} season={seasonAt().n} /> : <Locked f={F.ciudad} />}
    </GameScreen>
  );
}
