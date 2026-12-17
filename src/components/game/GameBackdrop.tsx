import PsSounds from "./PsSounds";
/** Fondo de consola a todo el ancho (noche azul con luces suaves). Lo usa el Juego.
 *  Móvil: las luces empiezan más abajo, para que arriba el fondo sea del mismo negro azulado que la barra fija (Pau, 17-12-2026). */
export default function GameBackdrop({ children }: { children: React.ReactNode }) {
  return (
    <div className="game-dark relative left-1/2 -mb-8 -mt-8 max-sm:-mb-24 max-sm:-mt-6 min-h-[calc(100vh-108px)] min-h-[calc(100dvh-108px)] w-screen -translate-x-1/2 overflow-hidden md:-mb-10 md:-mt-10">
      <div className="pointer-events-none absolute inset-0 bg-[#070a17]" />
      <div className="game-glow pointer-events-none absolute -left-40 -top-40 max-sm:top-[34%] h-[560px] w-[560px] rounded-full bg-[#0070d1] opacity-60 blur-[160px]" />
      <div className="game-glow pointer-events-none absolute -right-40 top-[30%] max-sm:top-[62%] h-[480px] w-[480px] rounded-full bg-[#7b2ff7] opacity-50 blur-[160px] [animation-delay:2s]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,.06)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:linear-gradient(180deg,#000,transparent_70%)]" />
      <PsSounds />
      <div className="relative mx-auto max-w-[1120px] px-5 py-8 max-sm:px-4 max-sm:pb-20 max-sm:pt-3 md:py-10">{children}</div>
    </div>
  );
}
