/** Mientras llega la portada del juego: el hueco del mapa, del mismo tamaño, para que nada salte. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Cargando" className="relative left-1/2 h-[calc(100dvh-210px)] w-[min(calc(100vw-24px),1700px)] -translate-x-1/2">
      <div className="vm-sky h-full w-full rounded-[28px] ring-1 ring-white/15 motion-safe:animate-pulse" />
    </div>
  );
}
