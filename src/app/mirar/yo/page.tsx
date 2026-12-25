import Link from "next/link";
import Bola, { type BolaName } from "@/components/ui/Bola";
import Go from "@/components/ui/Go";
import { LUCIA } from "@/lib/mirar/datos";

const MAS: [string, string, string, BolaName][] = [
  ["/album", "Álbum", "Los cromos que ganas con los cursos", "album"],
  ["/juego/objetivos", "Objetivos", "Misiones, racha y premios", "objetivos"],
  ["/calendar", "Calendario", "Las clases en directo", "calendario"],
  ["/members", "Miembros", "Tus compañeros", "miembros"],
];

/** Lo que en el móvil no cabe en la barra de abajo (como /yo en la escuela). */
export default function Page() {
  return (
    <div className="mx-auto max-w-[640px]">
      <h1 className="mb-5 text-[34px] font-extrabold leading-tight tracking-[-0.02em]">{LUCIA.name}</h1>
      <ul className="overflow-hidden rounded-[28px] bg-white">
        {MAS.map(([href, name, line, bola], i) => (
          <li key={href} className={i ? "border-t border-black/[.06]" : ""}>
            <Link href={href} className="flex min-h-[76px] items-center gap-3.5 px-4 py-2.5">
              <Bola name={bola} size={48} />
              <span className="min-w-0 flex-1">
                <span className="block text-[18px] font-bold leading-snug">{name}</span>
                <span className="block text-[15px] leading-snug text-[#6b7080]">{line}</span>
              </span>
              <Go />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
