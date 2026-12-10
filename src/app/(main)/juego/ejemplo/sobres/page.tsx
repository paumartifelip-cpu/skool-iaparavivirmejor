import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/auth";
import { ABILITIES, abilityText, charImage, GAME_CHARACTERS, type GameChar } from "@/lib/game/vm-rules";
import DemoOpenings, { type Demo } from "./DemoOpenings";

export const metadata = { title: "Ejemplo: abrir sobres y cofres" };

const pick = (slug: string) => GAME_CHARACTERS.find((c) => c.slug === slug)!;
const card = (c: GameChar) => ({ name: c.name, image: charImage(c), ability: ABILITIES[c.ability].name, text: abilityText(c.ability, c.value) });

/**
 * Solo para el administrador: abrir sobres y cofres como los ve una alumna.
 * Todo es de mentira: no se gasta ni se guarda nada.
 */
export default async function EjemploSobresPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  const normal = pick("pepe-seta");
  const plata = pick("fortu-nata");
  const oro = pick("fortale-za");
  const demos: Demo[] = [
    { group: "sobre", label: "Sobre: sale uno normal", drop: { tier: "comun", repeat: false, card: card(normal) } },
    { group: "sobre", label: "Sobre: sale uno de Plata", drop: { tier: "plata", repeat: false, card: card(plata) } },
    { group: "sobre", label: "Sobre: sale uno de Oro", drop: { tier: "oro", repeat: false, card: card(oro) } },
    { group: "sobre", label: "Sobre: sale uno repetido", drop: { tier: "comun", repeat: true, coins: 5, card: card(normal) } },
    { group: "cofre", label: "Cofre: monedas", prize: { kind: "monedas", coins: 6 } },
    { group: "cofre", label: "Cofre: ataque extra", prize: { kind: "ataque", coins: 0 } },
    { group: "cofre", label: "Cofre: protector", prize: { kind: "protector", coins: 0 } },
    { group: "cofre", label: "Cofre: un sobre", prize: { kind: "sobre", coins: 0 } },
  ];
  return (
    <div className="space-y-8">
      <div>
        <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45">Ejemplo · solo lo ves tú</p>
        <h1 className="mt-2 text-[44px] font-semibold leading-[1.02] tracking-[-0.04em]">Así lo ve una alumna</h1>
        <p className="mt-3 max-w-[640px] text-[17px] text-white/60">
          Toca un botón para ver la animación de abrir un sobre o el cofre gratis, igual que la ve una alumna. Es de mentira: no se gasta ni se guarda nada.
        </p>
      </div>
      <DemoOpenings demos={demos} />
    </div>
  );
}
