import GameBackdrop from "@/components/game/GameBackdrop";

/** Todas las pantallas del juego van sobre un fondo oscuro a todo el ancho, como en una consola. */
export default function JuegoLayout({ children }: { children: React.ReactNode }) {
  return <GameBackdrop>{children}</GameBackdrop>;
}
