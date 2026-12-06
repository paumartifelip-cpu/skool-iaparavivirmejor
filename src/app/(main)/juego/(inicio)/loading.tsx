/** Mientras llega una pantalla del juego: lo mismo que en el resto de la web, pero sobre el fondo oscuro. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Cargando" className="space-y-8 motion-safe:animate-pulse">
      <div>
        <div className="h-3 w-40 rounded bg-white/10" />
        <div className="mt-4 h-12 w-96 max-w-full rounded-2xl bg-white/[.08]" />
      </div>
      <div className="aspect-[2/1] w-full rounded-3xl bg-white/[.06]" />
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/[.06]" />
        ))}
      </div>
    </div>
  );
}
