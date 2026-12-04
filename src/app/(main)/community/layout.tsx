/** Comunidad: fondo claro con luces suaves de color (como la consola, pero de día). */
export default function CommunityLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="game-glow absolute -left-40 -top-32 h-[520px] w-[520px] rounded-full bg-[#7cb8ff] opacity-40 blur-[150px]" />
        <div className="game-glow absolute -right-32 top-[20%] h-[460px] w-[460px] rounded-full bg-[#c9a7ff] opacity-35 blur-[150px] [animation-delay:2s]" />
        <div className="absolute bottom-[-200px] left-[30%] h-[420px] w-[520px] rounded-full bg-[#ffd6e8] opacity-40 blur-[160px]" />
        <div className="absolute inset-0 bg-[radial-gradient(rgba(0,0,0,.045)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:linear-gradient(180deg,#000,transparent_60%)]" />
      </div>
      {children}
    </>
  );
}
