/**
 * Lo que se ve al instante al cambiar de pestaña dentro del juego (Personajes, Tienda, Objetivos…): la barra
 * de arriba se queda y aquí aparece el hueco de la página. Sin esto, el toque parecía no hacer nada hasta que llegaba.
 */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Cargando" className="mt-6 motion-safe:animate-pulse max-sm:mt-4">
      <div className="h-8 w-52 rounded-xl bg-white/[.09]" />
      <div className="mt-3 h-4 w-72 max-w-full rounded-lg bg-white/[.06]" />
      <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="aspect-[3/4] rounded-[22px] bg-white/[.06]" />
        ))}
      </div>
    </div>
  );
}
