// Aspecto de los cromos del álbum (se usa en el servidor y en el navegador).
// Todos los cromos llevan el mismo marco blanco de pegatina: no hay Normal, Plata ni Oro a la vista
// (esas formas son solo de los personajes del juego). La rareza se guarda en la base de datos, pero no se enseña.
// Aparte, el brillo dorado (aprobar todos los tests del curso) puede tenerlo cualquier cromo.
const STICKER = {
  gems: 1,
  frame: "linear-gradient(160deg,#ffffff,#f3f4f6 60%,#ffffff)",
  text: "#5b6570",
  glow: "rgba(0,0,0,.22)",
  shine: false,
};
/** Mismo marco para todos; `label` solo lo usa el panel de admin al crear un cromo. */
export const RARITY: Record<string, { label: string; gems: number; frame: string; text: string; glow: string; shine: boolean }> = {
  comun: { label: "Normal", ...STICKER },
  plata: { label: "Plata", ...STICKER },
  oro: { label: "Oro", ...STICKER },
};
