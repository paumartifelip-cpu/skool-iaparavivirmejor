/**
 * Fondo de consola «de día» para todas las páginas de dentro: luces suaves de color y una trama de puntos.
 * Las pantallas oscuras (Juego, vista Cine) lo tapan con su propia noche.
 * En el móvil no sale: fondo liso (más limpio, y los desenfoques grandes que se mueven frenan al desplazar).
 */
export default function LightBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden max-sm:hidden md:hidden">
      <div className="game-glow absolute -left-40 -top-32 h-[520px] w-[520px] rounded-full bg-[#7cb8ff] opacity-40 blur-[150px]" />
      <div className="game-glow absolute -right-32 top-[20%] h-[460px] w-[460px] rounded-full bg-[#c9a7ff] opacity-35 blur-[150px] [animation-delay:2s]" />
      <div className="absolute bottom-[-200px] left-[30%] h-[420px] w-[520px] rounded-full bg-[#ffd6e8] opacity-40 blur-[160px]" />
      <div className="absolute inset-0 bg-[radial-gradient(rgba(0,0,0,.045)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:linear-gradient(180deg,#000,transparent_60%)]" />
    </div>
  );
}
