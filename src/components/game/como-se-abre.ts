import type { GoalView } from "@/lib/game/objectives";

/** El botón de cada paso, dicho entero (en el móvil va grande y solo). */
const IR: Record<string, string> = { Jugar: "Jugar ahora", Abrir: "Abrir mi sobre", Aprender: "Hacer una lección", "Mis personajes": "Ver mis personajes" };
export const textoIr = (go: string) => IR[go] ?? go;

/**
 * Algo del juego que aún está cerrado, en una frase y con un botón que lleva directo a lo que hay que hacer.
 * `goalId` es el paso que lo abre; `current`, el paso que toca ahora (los pasos van en orden).
 */
export function comoSeAbre(current: GoalView | null | undefined, goalId: string | undefined) {
  if (!current) return { text: "Haz los Primeros pasos y se abre.", href: "/juego/objetivos/pasos", go: "Ver los pasos" };
  if (current.state === "reclamar") return { text: current.id === goalId ? "Recoge tu premio y se abre." : "Recoge tu premio para seguir.", href: "/juego/objetivos/pasos", go: "Recoger mi premio" };
  return {
    text: current.id === goalId ? `${current.goal} y se abre.` : `Primero: ${current.goal.charAt(0).toLowerCase()}${current.goal.slice(1)}.`,
    href: current.href,
    go: textoIr(current.go),
  };
}
