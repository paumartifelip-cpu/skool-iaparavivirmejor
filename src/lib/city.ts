import "server-only";
import { db } from "./db";
import { BUILDINGS, seasonAt, type BuildingId } from "./game-rules";

/** Tu ciudad: edificios con poderes. Se reinicia cada temporada (los cromos y el nivel se quedan). */

export function buildingLevel(userId: string, b: BuildingId): number {
  const r = db.prepare("SELECT level FROM city WHERE user_id = ? AND season = ? AND building = ?").get(userId, seasonAt().n, b) as
    | { level: number }
    | undefined;
  return r?.level ?? 0;
}

export function cityOf(userId: string): Record<BuildingId, number> {
  const rows = db.prepare("SELECT building, level FROM city WHERE user_id = ? AND season = ?").all(userId, seasonAt().n) as {
    building: BuildingId;
    level: number;
  }[];
  const out = Object.fromEntries(Object.keys(BUILDINGS).map((k) => [k, 0])) as Record<BuildingId, number>;
  for (const r of rows) out[r.building] = r.level;
  return out;
}
