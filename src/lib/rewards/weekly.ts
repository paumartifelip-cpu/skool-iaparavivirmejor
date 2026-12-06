import "server-only";
import { weekWindow } from "@/lib/rewards/coins";

/** Esta semana y la anterior (para las divisiones). */
export function weeks() {
  const now = weekWindow();
  const last = weekWindow(new Date(Date.parse(now.since.replace(" ", "T") + "Z") - 864e5));
  return { now, last };
}
