/**
 * Lo que se ve al instante al hacer clic en cualquier página que no tenga su propia pantalla de carga
 * (lecciones, logros, perfil, publicaciones, juego…). La cabecera se queda y así se nota que el clic ha funcionado.
 * Usa el color del texto con poca opacidad: se ve igual en las páginas claras y en las oscuras.
 */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Cargando" className="motion-safe:animate-pulse">
      <div className="h-9 w-56 rounded-xl bg-current opacity-[.07]" />
      <div className="mt-3 h-4 w-80 max-w-full rounded-lg bg-current opacity-[.05]" />
      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <div className="aspect-[16/9] rounded-2xl bg-current opacity-[.06]" />
          <div className="h-4 w-3/4 rounded bg-current opacity-[.06]" />
          <div className="h-4 w-2/3 rounded bg-current opacity-[.05]" />
          <div className="h-4 w-1/2 rounded bg-current opacity-[.05]" />
        </div>
        <div className="hidden space-y-3 lg:block">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-14 rounded-xl bg-current opacity-[.05]" />
          ))}
        </div>
      </div>
    </div>
  );
}
