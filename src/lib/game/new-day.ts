import "server-only";
import { cache } from "react";
import { touchUser } from "@/lib/community/social";
import { dayKey } from "@/lib/game/game";
import { mondayOf } from "@/lib/game/vm";
import { applyProtectors } from "@/lib/game/vm-cards";

/**
 * Primera visita del día, entre por donde entre: apunta el día y, si ayer faltó y tiene un protector guardado, lo gasta y la
 * racha sigue. (Antes solo se gastaba al abrir el Juego: quien entraba por Cursos la perdía con protectores guardados.)
 * Devuelve true si es la primera vez que se le ve hoy. Una sola vez por petición, la llame quien la llame.
 */
export const openDay = cache(async (userId: string): Promise<boolean> => {
  if (!(await touchUser(userId))) return false;
  try {
    await applyProtectors(userId, mondayOf(dayKey()));
  } catch (e) {
    console.error("[racha] protectores", e); // un fallo aquí nunca deja a nadie sin página
  }
  return true;
});
