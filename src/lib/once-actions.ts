"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "./auth";
import { balanceOf } from "./coins";
import { db, tx } from "./db";
import { divisionOf } from "./divisions";
import { guard, UserError } from "./errors";
import { dayKey } from "./game";
import { myPlayers, saveLineup, simulate, todayMatch } from "./once";
import { isFormation, MATCH_COINS, resultOf, XI, type Match } from "./once-rules";
import { limit } from "./rate-limit";

/**
 * Mi Once: guardar la alineación y jugar el partido del día.
 * Todo se comprueba aquí: solo puedes alinear cromos tuyos, y el resultado lo decide el servidor.
 */

async function saveOnceImpl(formation: string, ids: (string | null)[]) {
  const user = await requireUser();
  limit(user, "game");
  if (!isFormation(formation)) throw new UserError("Esa formación no existe.");
  if (!Array.isArray(ids) || ids.length !== XI) throw new UserError("Un equipo tiene 11 jugadores.");
  const mine = new Set(myPlayers(user.id).map((p) => p.id));
  const seen = new Set<string>();
  const clean = ids.map((id) => {
    if (id === null) return null;
    if (typeof id !== "string" || !mine.has(id)) throw new UserError("Ese cromo no es tuyo.");
    if (seen.has(id)) throw new UserError("Un cromo no puede jugar en dos sitios a la vez.");
    seen.add(id);
    return id;
  });
  saveLineup(user.id, formation, clean);
  revalidatePath("/juego/once");
  return true;
}

async function playMatchImpl(): Promise<{ match: Match; balance: number }> {
  const user = await requireUser();
  limit(user, "game");
  if (todayMatch(user.id)) throw new UserError("Hoy ya has jugado. Mañana, otro partido.");
  const admin = user.role === "admin";
  // Los administradores juegan para probar, pero sin división ni monedas
  const division = admin ? 10 : divisionOf(user.id).division;
  const sim = simulate(user.id, division);
  const coins = admin ? 0 : MATCH_COINS[resultOf(sim)];
  const day = dayKey();
  tx(() => {
    const ins = db
      .prepare(
        `INSERT OR IGNORE INTO once_matches (user_id, day, rival_name, rival_crest, rival_user, me, them, gf, ga, events, coins)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(user.id, day, sim.rival.name, sim.rival.crest, sim.rival.user ? 1 : 0, sim.me, sim.rival.strength, sim.gf, sim.ga, JSON.stringify(sim.events), coins);
    if (!ins.changes) throw new UserError("Hoy ya has jugado. Mañana, otro partido.");
    if (coins > 0) {
      const r = resultOf(sim);
      const note = `${r === "win" ? "Victoria" : r === "draw" ? "Empate" : "Derrota"} ${sim.gf}-${sim.ga} contra ${sim.rival.name}`;
      db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'once', ?, ?)").run(user.id, coins, day, note);
    }
  });
  // Sin revalidar aquí: la página se refresca al acabar la animación, para no destripar el resultado
  return { match: todayMatch(user.id)!, balance: balanceOf(user.id) };
}

export async function saveOnce(...args: Parameters<typeof saveOnceImpl>) {
  return guard(saveOnceImpl, args);
}
export async function playMatch(...args: Parameters<typeof playMatchImpl>) {
  return guard(playMatchImpl, args);
}
