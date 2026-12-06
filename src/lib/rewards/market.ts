import "server-only";
import { db } from "@/lib/core/db";
import type { Slot } from "@/lib/rewards/market-items";

/** Lo que tiene comprado (o ganado) un alumno en el mercado. */
export async function ownedItems(userId: string): Promise<Set<string>> {
  return new Set((await db.prepare("SELECT item_id FROM user_items WHERE user_id = ?").all(userId) as { item_id: string }[]).map((r) => r.item_id));
}

/** Columna de la tabla users donde se guarda lo que lleva puesto en cada hueco. */
export const SLOT_COLUMN: Record<Slot, "card_design" | "name_color" | "badge" | "frame" | "celebration"> = {
  design: "card_design",
  color: "name_color",
  badge: "badge",
  frame: "frame",
  fx: "celebration",
};

export async function equipped(userId: string): Promise<Record<Slot, string | null>> {
  const r = await db.prepare("SELECT card_design, name_color, badge, frame, celebration FROM users WHERE id = ?").get(userId) as
    | { card_design: string | null; name_color: string | null; badge: string | null; frame: string | null; celebration: string | null }
    | undefined;
  return { design: r?.card_design ?? null, color: r?.name_color ?? null, badge: r?.badge ?? null, frame: r?.frame ?? null, fx: r?.celebration ?? null };
}
