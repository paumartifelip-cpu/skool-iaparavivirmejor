/**
 * Lo que se ve al instante al cambiar de pestaña, mientras llega la página (la cabecera se queda).
 * Así se nota que el clic ha funcionado aunque la página tarde un poco.
 */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Cargando" className="motion-safe:animate-pulse">
      <div className="h-9 w-56 rounded-xl bg-black/[.06]" />
      <div className="mt-3 h-4 w-80 max-w-full rounded-lg bg-black/[.045]" />
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-black/[.05] bg-white/70">
            <div className="aspect-[16/9] bg-black/[.05]" />
            <div className="space-y-2 p-4">
              <div className="h-4 w-3/4 rounded bg-black/[.06]" />
              <div className="h-3 w-1/2 rounded bg-black/[.045]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
