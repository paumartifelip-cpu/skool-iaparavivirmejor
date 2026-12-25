import "server-only";
import { mapView, WORLD } from "@/lib/game/vm";
import { TEAM_IDS, TEAMS, type TeamId } from "@/lib/game/vm-rules";

/** Un número fijo a partir de un texto (para que el ejemplo salga siempre igual). */
export const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);

/** Reparto inventado del mapa: cada equipo fuerte en su zona, y un 40 % del mundo aún libre. */
const ZONES: Record<string, [TeamId, number][]> = {
  EU: [["azul", 60], ["rojo", 10], ["verde", 10]],
  SA: [["azul", 50], ["rojo", 25], ["amarillo", 5]],
  NA: [["rojo", 40], ["azul", 15]],
  AF: [["verde", 45], ["amarillo", 10], ["azul", 5]],
  AS: [["amarillo", 40], ["verde", 15], ["rojo", 5]],
  OC: [["amarillo", 30], ["azul", 10]],
};

/** El mapa de verdad con dueños inventados (para el ejemplo del administrador y la muestra de la escuela). */
export async function mapaInventado() {
  const byId = new Map(WORLD.map((c) => [c.id, c]));
  return (await mapView(null)).countries.map((c) => {
    const w = byId.get(c.id)!;
    let roll = hash(c.id) % 100;
    let owner: TeamId | null = null;
    for (const [t, pct] of ZONES[w.c] ?? []) {
      if (roll < pct) {
        owner = t;
        break;
      }
      roll -= pct;
    }
    if (c.capital) owner = TEAM_IDS.find((t) => TEAMS[t].capital === c.id) ?? owner;
    return { ...c, owner, defense: owner ? 1 + (hash(c.id + "d") % c.max) : 0, progress: owner ? 0 : hash(c.id + "p") % 3 };
  });
}
