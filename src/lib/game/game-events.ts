import "server-only";
import { db } from "@/lib/core/db";
import { eventAt, weekIndex } from "@/lib/game/game-rules";

/** El evento de la semana y, si es la «Semana de la familia», qué familia sale premiada (va rotando). */
export async function weekEvent(d = new Date()) {
  const ev = eventAt(d);
  let shelf: string | null = null;
  if (ev.code === "familia") {
    const shelves = (
      await db
                .prepare(
                  `SELECT DISTINCT c.shelf FROM cards k JOIN courses c ON c.id = k.course_id
           WHERE k.active = 1 AND c.published = 1 AND c.shelf IS NOT NULL AND c.shelf <> '' ORDER BY c.shelf`,
                )
                .all() as { shelf: string }[]
    ).map((r) => r.shelf);
    if (shelves.length) shelf = shelves[Math.floor(weekIndex(d) / 5) % shelves.length];
  }
  const text = ev.code === "familia" && shelf ? `La familia «${shelf}» produce y cobra el doble.` : ev.text;
  return { ...ev, text, shelf };
}

/** Multiplicador del evento para un cromo en la tirada de un día (dados dobles o familia de la semana). */
export async function eventRollMult(day: string, shelf: string | null) {
  const ev = await weekEvent(new Date(`${day}T12:00:00Z`));
  return (ev.code === "dados" ? 2 : 1) * (ev.code === "familia" && shelf && ev.shelf === shelf ? 2 : 1);
}
