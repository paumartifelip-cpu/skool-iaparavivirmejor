import Avatar from "@/components/ui/Avatar";
import Cover from "@/components/ui/Cover";
import Bola, { type BolaName } from "@/components/ui/Bola";
import { norm, type Item } from "@/lib/search/engine";

const LABEL: Record<Item["k"], string> = { pagina: "", curso: "Curso", leccion: "Lección", post: "Publicación", miembro: "Miembro" };
const ICON: Partial<Record<string, BolaName>> = {
  cursos: "cursos", comunidad: "comunidad", calendario: "calendario", miembros: "miembros", mapa: "miembros", perfil: "miembros", certificados: "objetivos", about: "inicio",
  album: "album", juego: "juego", como: "juego", tienda: "tienda", objetivos: "objetivos", pasaporte: "pasaporte", personajes: "album",
};

/** El título con las palabras encontradas en negrita. */
function Marked({ text, words }: { text: string; words: string[] }) {
  const set = new Set(words);
  return text.split(/([\p{L}\p{N}]+)/u).map((p, i) => {
    const w = i % 2 ? norm(p).replace(/^0+(?=\d)/, "") : "";
    return w && set.has(w) ? (
      <strong key={i} className="font-bold [overflow-wrap:anywhere]">
        {p}
      </strong>
    ) : (
      p
    );
  });
}

/** Un resultado del buscador: igual en las sugerencias y en la página de resultados. */
export default function SearchRow({ item, words, text }: { item: Item; words: string[]; text?: string }) {
  return (
    <span className="flex items-center gap-3">
      <span className="grid h-10 w-14 max-sm:w-12 shrink-0 place-items-center" aria-hidden>
        {item.k === "curso" ? (
          <Cover src={item.i} title={item.t} size="xs" className="h-10 w-14 max-sm:w-12 rounded-md" />
        ) : item.k === "miembro" ? (
          <Avatar user={{ name: item.t, avatar: item.i ?? null }} size={38} link={false} />
        ) : (
          <span className="grid h-10 w-10 place-items-center rounded-full bg-black/[.05] text-[17px] text-ink-2">
            {item.k === "leccion" ? (
              <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4" fill="currentColor">
                <path d="M7 4.5v15l12-7.5z" />
              </svg>
            ) : (
              <Bola name={item.k === "post" ? "comunidad" : (ICON[item.id] ?? "inicio")} size={30} />
            )}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 max-sm:line-clamp-none max-sm:text-[18px] max-sm:font-medium text-[15px] leading-snug text-ink">
          <Marked text={item.t} words={words} />
        </span>
        <span className="block truncate max-sm:mt-0.5 max-sm:whitespace-normal max-sm:text-[17px] text-[13px] text-mute">{[LABEL[item.k], item.s].filter(Boolean).join(" · ")}</span>
        {text && <span className="line-clamp-1 text-[13px] text-mute max-sm:hidden">{text}</span>}
      </span>
    </span>
  );
}
