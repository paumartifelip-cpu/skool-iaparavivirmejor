import Link from "next/link";
import Cover from "@/components/ui/Cover";

/** El apartado de cursos que en realidad son apps (Rumbo, Ringo…): va al final, en círculos. */
export const APPS_SHELF = "Apps";
export const isAppsShelf = (name: string | null | undefined) => /^(apps?|aplicaciones)$/i.test(name?.trim() ?? "");

type App = { id: string; title: string; cover: string | null; published?: boolean | number };

export default function AppCircles({
  apps,
  dark,
  onOpen,
  hrefOf,
}: {
  apps: App[];
  dark?: boolean;
  /** Abrir la ficha (vista ilustrada) … */
  onOpen?: (id: string) => void;
  /** … o ir a un enlace (vista Cine). */
  hrefOf?: (id: string) => string;
}) {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-7 sm:gap-x-9">
      {apps.map((a) => {
        const inner = (
          <>
            <span
              className={`relative block h-[92px] w-[92px] overflow-hidden rounded-full shadow-[0_10px_24px_-10px_rgba(0,0,0,.35)] ring-4 transition duration-300 group-hover:scale-105 sm:h-[108px] sm:w-[108px] ${
                dark ? "ring-white/10 group-hover:ring-white/60" : "ring-white group-hover:ring-[#ff9f0a]"
              } ${a.published === false || a.published === 0 ? "opacity-60" : ""}`}
            >
              <Cover src={a.cover} title={a.title} size="xs" loading="lazy" draggable={false} className="h-full w-full" />
            </span>
            <span className={`mt-2.5 block w-[100px] text-center text-[14px] font-semibold leading-tight sm:w-[116px] ${dark ? "text-white/90" : "text-ink"}`}>
              {a.title}
            </span>
          </>
        );
        return (
          <li key={a.id}>
            {hrefOf ? (
              <Link href={hrefOf(a.id)} scroll={false} className="group flex flex-col items-center">
                {inner}
              </Link>
            ) : (
              <button type="button" onClick={() => onOpen?.(a.id)} className="group flex flex-col items-center">
                {inner}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
