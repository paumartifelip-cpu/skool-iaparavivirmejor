/** Lo que se ve al instante mientras llega el Inicio: las mismas tres partes, en gris. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Cargando" className="motion-safe:animate-pulse">
      <div className="h-10 w-64 max-w-full rounded-xl bg-black/[.06]" />
      <div className="mt-3 h-4 w-80 max-w-full rounded-lg bg-black/[.045]" />
      <div className="mt-6 h-[420px] rounded-[28px] bg-black/[.05] sm:rounded-[32px]" />
      <div className="mt-10 h-6 w-40 rounded-lg bg-black/[.05]" />
      <div className="mt-4 grid gap-4 md:grid-cols-3 md:gap-6">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-[150px] rounded-[24px] bg-black/[.045] md:h-[290px]" />
        ))}
      </div>
    </div>
  );
}
