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

export type EggStage = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type EggVisualState = {
  /** 0 = intacto, 1..8 = grietas progresivas hasta que asoman ojos y patitas, 9 = abierto hoy */
  stage: EggStage;
  /** Escala visual del huevo (crece cada día que aguanta sin romperse). */
  scale: number;
  /** Cuántos días lleva incubándose el huevo actual (nunca se dice cuántos faltan). */
  daysInEgg: number;
  /** Si se ha abierto hoy, revela qué tipo de huevo era y qué premio dio. */
  hatchedToday: EggReward | null;
  /** Recién estrenado: el anterior se abrió hoy y su premio ya está abierto. */
  fresh?: boolean;
};

export function eggStageCopy(stage: EggStage, daysInEgg: number, fresh?: boolean): { title: string; subtitle: string } {
  if (fresh) {
    return {
      title: "¡Huevo nuevo!",
      subtitle: "Ya abriste el anterior. Este empieza a crecer mañana con tu racha: nadie sabe cuánto tardará en romperse.",
    };
  }
  if (stage === 9) {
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
  if (stage <= 2) {
    return {
      title: "Empieza a agrietarse",
      subtitle: "Se ven las primeras grietas muy finas. Cuanto más crezca antes de romperse, mejor será lo que salga.",
    };
  }
  if (stage <= 4) {
    return {
      title: "Brilla por dentro",
      subtitle: "Las grietas se extienden y empieza a salir una luz cálida del interior. Sigue con tu racha.",
    };
  }
  if (stage === 5) {
    return {
      title: "Se ha soltado un trocito",
      subtitle: "Ya se intuye algo peludo dentro del huevo… cada día está más cerca.",
    };
  }
  if (stage <= 7) {
    return {
      title: "¡Te está mirando desde dentro!",
      subtitle: "Asoman los ojitos por la grieta y el huevo se mueve… ¡no cortes la racha ahora!",
    };
  }
  return {
    title: "¡Está a punto de estallar!",
    subtitle: "La tapa se levanta y ya agarra el borde con las patitas. Puede abrirse en cualquier momento.",
  };
}
