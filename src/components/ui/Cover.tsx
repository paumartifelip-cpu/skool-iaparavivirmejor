import { coverSet } from "@/lib/courses/cover-src";

/**
 * Portada de un curso, serie o evento. Si no hay foto, nunca deja un hueco
 * gris: pinta una portada propia (degradado pastel + formas suaves + título),
 * siempre la misma para el mismo título.
 */
const PALETTES = [
  ["#ffd6a5", "#ff9f7a", "#ff7a59"], // melocotón
  ["#cdeaff", "#8ec5ff", "#5b8def"], // cielo
  ["#e4d4ff", "#b79cff", "#8b6cf0"], // lavanda
  ["#c9f2e0", "#7fdcb5", "#2fb592"], // menta
  ["#ffe7a3", "#ffc94d", "#f5a000"], // sol
  ["#ffd1e1", "#ff9cc0", "#ef5f97"], // rosa
  ["#d3f0f7", "#86d3e6", "#3aa7c4"], // turquesa
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

type Size = "none" | "xs" | "sm" | "md" | "lg";
/** Lo que ocupa de ancho cada una, más o menos (la grande, casi toda la pantalla del móvil). */
const WIDTH: Record<Size, string> = { xs: "130px", sm: "(min-width: 768px) 300px, 60vw", md: "(min-width: 768px) 360px, 92vw", none: "(min-width: 768px) 360px, 92vw", lg: "(min-width: 768px) 560px, 92vw" };

export default function Cover({
  src,
  title,
  className = "",
  size = "md",
  loading,
  sizes,
  draggable,
}: {
  src?: string | null;
  title: string;
  /** Clases de tamaño/forma: las mismas que llevaría la <img>. */
  className?: string;
  /** Tamaño del texto de la portada inventada. */
  size?: Size;
  loading?: "eager" | "lazy";
  /** Ancho con el que se ve (para bajar la foto del tamaño justo). Si no, el normal de su `size`. */
  sizes?: string;
  draggable?: boolean;
}) {
  if (src) {
    const set = coverSet(src);
    const width = sizes ?? WIDTH[size];
    // `src` va el último: si no, Safari empieza a bajar la grande antes de saber que hay una pequeña
    // eslint-disable-next-line @next/next/no-img-element
    return <img loading={loading} fetchPriority={loading === "eager" && size === "lg" ? "high" : undefined} sizes={set && (loading === "lazy" ? `auto, ${width}` : width)} srcSet={set} src={src} alt="" decoding="async" draggable={draggable} className={`object-cover ${className}`} />;
  }
  const h = hash(title || "·");
  const [a, b, c] = PALETTES[h % PALETTES.length];
  const angle = 120 + (h % 90);
  const initial = (title || "·").trim().replace(/^[^\p{L}\p{N}]+/u, "").charAt(0).toUpperCase() || "·";
  const text: Record<Size, string> = {
    none: "",
    xs: "",
    sm: "text-[13px] leading-tight",
    md: "text-[clamp(15px,2.2vw,22px)] leading-tight",
    lg: "text-[clamp(20px,3vw,34px)] leading-[1.1]",
  };
  return (
    <div
      aria-hidden
      className={`relative overflow-hidden ${className}`}
      style={{ background: `linear-gradient(${angle}deg, ${a} 0%, ${b} 55%, ${c} 100%)` }}
    >
      <span className="absolute -right-[12%] -top-[30%] aspect-square w-[60%] rounded-full bg-white/25" />
      <span className="absolute -bottom-[35%] -left-[10%] aspect-square w-[55%] rounded-full bg-white/15" />
      <span className="absolute bottom-[18%] right-[14%] aspect-square w-[9%] rounded-full bg-white/40" />
      {size === "none" ? null : size === "xs" ? (
        <span className="absolute inset-0 grid place-items-center text-[22px] font-black text-white drop-shadow-sm">{initial}</span>
      ) : (
        <span className={`absolute inset-x-0 bottom-0 line-clamp-3 p-[7%] font-bold tracking-tight text-white drop-shadow-[0_1px_8px_rgba(0,0,0,.18)] ${text[size]}`}>
          {title}
        </span>
      )}
    </div>
  );
}
