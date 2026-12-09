/**
 * El huevo misterioso de la racha.
 * Nadie sabe cuántos días tarda en abrirse: cada huevo tiene una duración secreta (entre 3 y 21 días).
 * Cada día de racha el huevo crece un poco más y aparecen más grietas.
 * Cuanto más crece antes de romperse, mejor es lo que sale dentro.
 * Si rompes la racha antes de abrirlo, pierdes el progreso de incubación y empiezas con un huevo nuevo.
 */

export type EggTier = "pequeno" | "grande" | "gigante";

export type EggReward = {
  tier: EggTier;
  label: string;
  packs: number;
  gold: boolean;
  coins: number;
  rewardText: string;
};

export const EGG_REWARDS: Record<EggTier, EggReward> = {
  pequeno: {
    tier: "pequeno",
    label: "Huevo pequeño",
    packs: 1,
    gold: false,
    coins: 25,
    rewardText: "1 sobre + 25 monedas",
  },
  grande: {
    tier: "grande",
    label: "Huevo grande",
    packs: 2,
    gold: false,
    coins: 80,
    rewardText: "2 sobres + 80 monedas",
  },
  gigante: {
    tier: "gigante",
    label: "Huevo gigante",
    packs: 1,
    gold: true,
    coins: 200,
    rewardText: "1 personaje de Oro + 200 monedas",
  },
};

export type EggVisualState = {
  /** 0 = intacto, 1 = primeras grietas, 2 = muy agrietado con ojitos asomando, 3 = abierto hoy */
  stage: 0 | 1 | 2 | 3;
  /** Escala visual del huevo (crece cada día que aguanta sin romperse). */
  scale: number;
  /** Cuántos días lleva incubándose el huevo actual (nunca se dice cuántos faltan). */
  daysInEgg: number;
  /** Si se ha abierto hoy, revela qué tipo de huevo era y qué premio dio. */
  hatchedToday: EggReward | null;
};

export function eggStageCopy(stage: 0 | 1 | 2 | 3, daysInEgg: number): { title: string; subtitle: string } {
  if (stage === 3) {
    return {
      title: "¡El huevo se ha abierto!",
      subtitle: "Algo ha salido del cascarón. Entra en Mis personajes para abrir tu premio.",
    };
  }
  if (daysInEgg === 0) {
    return {
      title: "Huevo intacto",
      subtitle: "Haz una lección o juega hoy para empezar a incubarlo. Nadie sabe cuánto tardará en romperse.",
    };
  }
  if (stage === 0) {
    return {
      title: "Empieza a crecer",
      subtitle: "Todavía no tiene grietas, pero se nota calentito. Cuanto más crezca antes de romperse, mejor será lo que salga.",
    };
  }
  if (stage === 1) {
    return {
      title: "Aparecen las primeras grietas",
      subtitle: "Algo se está formando dentro. Sigue con tu racha cada día para ver hasta dónde crece.",
    };
  }
  return {
    title: "¡Algo se mueve dentro!",
    subtitle: "Brilla por las grietas y parece a punto de romperse… ¡no cortes la racha ahora!",
  };
}
