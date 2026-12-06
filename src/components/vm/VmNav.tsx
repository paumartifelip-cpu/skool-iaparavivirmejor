import Link from "next/link";
import Coin from "@/components/coins/Coin";
import { TEAMS, type TeamId } from "@/lib/vm-rules";

/** Barra de arriba del juego, como el menú de la consola: solo lo que ya tienes abierto. */
export default function VmNav({
  current,
  team,
  coins,
  shop,
  cards,
}: {
  current: "mapa" | "personajes" | "tienda" | "ciudades" | "pasaporte" | "como" | "admin";
  team: TeamId | null;
  coins: number;
  shop: boolean;
  cards: boolean;
}) {
  const items: [string, string, string][] = [["mapa", "Mapa", "/juego"]];
  if (cards) items.push(["personajes", "Personajes", "/juego/personajes"]);
  if (shop) items.push(["tienda", "Tienda", "/juego/tienda"]);
  items.push(["ciudades", "Ciudades", "/juego/ciudad"]);
  items.push(["pasaporte", "Pasaporte", "/juego/pasaporte"]);
  items.push(["como", "Cómo se juega", "/juego/como"]);
  if (current === "admin") items.push(["admin", "Panel", "/juego/admin"]);
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <nav className="flex max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap rounded-full bg-white/[.06] p-1 ring-1 ring-white/10" aria-label="Juego">
        {items.map(([id, name, href]) => (
          <Link
            key={id}
            href={href}
            className={`rounded-full px-5 py-2 text-[15px] font-medium transition ${current === id ? "vm-white" : "text-white/70 hover:text-white"}`}
          >
            {name}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-3 text-[15px]">
        {team && (
          <span className="flex items-center gap-2 rounded-full bg-white/[.06] px-4 py-2 ring-1 ring-white/10">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: TEAMS[team].color, boxShadow: `0 0 12px ${TEAMS[team].color}` }} />
            Equipo {TEAMS[team].name}
          </span>
        )}
        <span className="flex items-center gap-1.5 rounded-full bg-white/[.06] px-4 py-2 tabular-nums ring-1 ring-white/10">
          <Coin size={16} /> {coins.toLocaleString("es-ES")}
        </span>
      </div>
    </header>
  );
}
