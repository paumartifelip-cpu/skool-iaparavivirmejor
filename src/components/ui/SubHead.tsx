/**
 * Móvil: la cabecera de una pantalla de dentro (un apartado de cursos, la colección…): «‹» redondo y el título
 * grande, con una línea gris debajo si hace falta. Clara sobre gris (escuela) u oscura sobre el juego.
 */
export default function SubHead({
  title,
  sub,
  onBack,
  dark = false,
  back,
}: {
  title: string;
  sub?: string;
  onBack: () => void;
  dark?: boolean;
  back?: string;
}) {
  return (
    <div data-subhead className="mb-5 sm:hidden">
      {/* En el juego ya hay un «‹» redondo arriba (vuelve al juego): aquí, uno de texto que vuelve a la pantalla de antes */}
      {back ? (
        <button
          type="button"
          onClick={onBack}
          className={`-ml-1 flex min-h-11 items-center gap-1 pr-3 [font-size:17px] font-semibold active:opacity-70 ${dark ? "text-white/70" : "text-[#6b7080]"}`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="m14.5 6-6 6 6 6" />
          </svg>
          {back}
        </button>
      ) : (
        <button
          type="button"
          onClick={onBack}
          aria-label="Volver"
          className="grid h-11 w-11 place-items-center rounded-full active:opacity-70"
          style={
            dark
              ? { background: "rgba(255,255,255,.12)", color: "#fff" }
              : { background: "#fff", color: "#14161f" }
          }
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="m14.5 6-6 6 6 6" />
          </svg>
        </button>
      )}
      <h2
        className={`${back ? "mt-0.5" : "mt-3"} line-clamp-2 [font-size:30px] font-extrabold leading-[1.1] tracking-[-0.02em] ${dark ? "text-white" : "text-[#14161f]"}`}
      >
        {title}
      </h2>
      {sub && (
        <p
          className={`mt-1 [font-size:16px] ${dark ? "text-white/60" : "text-[#6b7080]"}`}
        >
          {sub}
        </p>
      )}
    </div>
  );
}
