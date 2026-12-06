import GameBackdrop from "@/components/game/GameBackdrop";
import GameTabsBar from "@/components/game/GameTabsBar";

/** Todas las pantallas del juego van sobre un fondo oscuro a todo el ancho, con las 4 secciones arriba. */
export default function JuegoLayout({ children }: { children: React.ReactNode }) {
  return (
    <GameBackdrop>
      <GameTabsBar />
      {children}
    </GameBackdrop>
  );
}
