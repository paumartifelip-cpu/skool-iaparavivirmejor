import "server-only";
import { db, tx } from "@/lib/core/db";
import { UserError } from "@/lib/core/errors";
import { dayKey } from "@/lib/game/game";
import { powersOf } from "@/lib/game/vm";
import { ALBUM_DAY_MAX, ALBUM_MAX_DAYS, albumCoins } from "@/lib/game/vm-rules";

/**
 * El álbum da monedas (docs/juego-vuelta-al-mundo.md, 5.1): cada personaje de curso que tienes da unas monedas al día
 * según las lecciones de su curso (el doble si aprobaste todos los tests de su curso). Se guardan hasta 3 días y se recogen con un botón.
 */

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const yesterday = () => new Date(Date.parse(dayKey()) - 864e5).toISOString().slice(0, 10);

/** Lo que da tu álbum al día y lo que hay para recoger ahora. La primera vez hay un día para recoger. */
export async function albumPending(userId: string) {
  const [rows, last, powers] = await Promise.all([
    db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.published = 1)::int AS lessons, uc.holo_at IS NOT NULL AS holo FROM user_cards uc JOIN cards k ON k.id = uc.card_id JOIN courses c ON c.id = k.course_id
         WHERE uc.user_id = ? AND k.active = 1`,
      )
      .all(userId) as Promise<{ lessons: number; holo: number }[]>,
    db.prepare("SELECT day FROM vm_album_claim WHERE user_id = ?").get(userId) as Promise<{ day: string } | undefined>,
    powersOf(userId),
  ]);
  // Con tope: salen cursos nuevos cada semana y el álbum no puede crecer sin fin
  const base = Math.min(ALBUM_DAY_MAX, rows.reduce((n, r) => n + albumCoins(r.lessons, !!r.holo), 0));
  const iman = powers.iman?.value ?? 0;
  const perDay = Math.round(base * (1 + iman / 100));
  const days = Math.min(ALBUM_MAX_DAYS, Math.max(0, daysBetween(last?.day ?? yesterday(), dayKey())));
  return { cards: rows.length, perDay, iman, days, coins: perDay * days };
}

/** Recoger las monedas del álbum. */
export function claimAlbum(userId: string) {
  return tx(async () => {
    const p = await albumPending(userId);
    if (!p.coins) throw new UserError(p.cards ? "Ahora no hay nada que recoger. Vuelve mañana." : "Acaba un curso para tener tu primer cromo del álbum.");
    const today = dayKey();
    await db
      .prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'mundo', ?, 'Tu álbum') ON CONFLICT DO NOTHING")
      .run(userId, p.coins, `album:${today}`);
    await db.prepare("INSERT INTO vm_album_claim (user_id, day) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET day = excluded.day").run(userId, today);
    return { coins: p.coins };
  }, "u:" + userId);
}
