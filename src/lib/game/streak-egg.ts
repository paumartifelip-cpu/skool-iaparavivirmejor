/**
 * El huevo misterioso de la racha.
 * Cada día de racha aparecen nuevas grietas en el huevo; al llegar a EGG_DAYS días seguidos,
 * se abre y aparece un personaje de Oro (+ monedas). Si rompes la racha antes de abrirlo,
 * pierdes el progreso de incubación y vuelves a empezar con un huevo nuevo.
 */

/** Días seguidos de racha necesarios para que se abra el huevo. */
export const EGG_DAYS = 14;

/** Monedas extra al abrirse el huevo (además del sobre dorado con personaje de Oro). */
export const EGG_COINS = 150;

export function eggStage(days: number): { label: string; hint: string } {
  if (days >= EGG_DAYS) {
    return {
      label: "¡Ha nacido un personaje!",
      hint: "Tu huevo misterioso se ha abierto. Pasa por Mis personajes para abrir tu sobre dorado.",
    };
  }
  if (days === 0) {
    return {
      label: "Sin incubar",
      hint: `Haz una lección o juega hoy para empezar a incubarlo. En ${EGG_DAYS} días seguidos se abrirá.`,
    };
  }
  const left = EGG_DAYS - days;
  const faltan = `Faltan ${left} ${left === 1 ? "día" : "días"} para que se abra.`;
  if (days <= 3) return { label: "Primeras grietas", hint: `El huevo empieza a calentarse. ${faltan}` };
  if (days <= 7) return { label: "Se agrieta cada día", hint: `Cada día aparecen nuevas grietas. ${faltan}` };
  if (days <= 11) return { label: "Algo brilla dentro", hint: `Ya se nota movimiento en el interior. ${faltan}` };
  return { label: "¡A punto de romperse!", hint: `No rompas la racha ahora. ${faltan}` };
}
