import "server-only";
import type { User } from "./auth";
import { unlockState, type FeatureState } from "./unlocks";

/** Estado de cada parte del juego para un usuario, por id. */
export function features(user: User) {
  return Object.fromEntries(unlockState(user).map((f) => [f.id, f])) as Record<FeatureState["id"], FeatureState>;
}
