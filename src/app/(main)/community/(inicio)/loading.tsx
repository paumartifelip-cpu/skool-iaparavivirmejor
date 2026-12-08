/**
 * Lo que se ve al instante al cambiar de pestaña, mientras llega la página (la cabecera se queda).
 * Así se nota que el clic ha funcionado aunque la página tarde un poco.
 */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Cargando" className="mx-auto max-w-[760px] space-y-5 motion-safe:animate-pulse">
      <div className="h-9 w-48 rounded-xl bg-black/[.06]" />
      <div className="h-16 rounded-[20px] bg-white/70 ring-1 ring-black/[.05]" />
      <div className="flex gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-9 w-24 rounded-full bg-black/[.05]" />
        ))}
      </div>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="h-40 rounded-[20px] bg-white/70 ring-1 ring-black/[.05]" />
      ))}
    </div>
  );
}
