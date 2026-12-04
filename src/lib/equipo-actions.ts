"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "./auth";
import { balanceOf } from "./coins";
import { db, tx } from "./db";
import { divisionOf } from "./divisions";
import { DUEL_COINS, resultOf, TEAM, type Duel } from "./equipo-rules";
import { myPlayers, saveTeam, simulate, todayDuel } from "./equipo";
import { guard, UserError } from "./errors";
import { dayKey } from "./game";
import { limit } from "./rate-limit";

/**
 * Tu Equipo: elegir a tus 5 y jugar el duelo del día.
 * Todo se comprueba aquí: solo puedes poner cromos tuyos, y el resultado lo decide el servidor.
 */

async function saveEquipoImpl(ids: (string | null)[]) {
  const user = await requireUser();
  limit(user, "game");
  if (!Array.isArray(ids) || ids.length !== TEAM) throw new UserError("Tu equipo tiene 5 miembros.");
  const mine = new Set(myPlayers(user.id).map((p) => p.id));
  const seen = new Set<string>();
  const clean = ids.map((id) => {
    if (id === null) return null;
    if (typeof id !== "string" || !mine.has(id)) throw new UserError("Ese cromo no es tuyo.");
    if (seen.has(id)) throw new UserError("Un cromo no puede estar dos veces en el equipo.");
    seen.add(id);
    return id;
  });
  saveTeam(user.id, clean);
  revalidatePath("/juego/equipo");
  return true;
}

async function playDuelImpl(): Promise<{ duel: Duel; balance: number }> {
  const user = await requireUser();
  limit(user, "game");
  if (todayDuel(user.id)) throw new UserError("Hoy ya has competido. Mañana, otra competición.");
  const admin = user.role === "admin";
  // Los administradores juegan para probar, pero sin división ni monedas
  const division = admin ? 10 : divisionOf(user.id).division;
  const sim = simulate(user.id, division);
  const r = resultOf(sim);
  const coins = admin ? 0 : DUEL_COINS[r] * (sim.comp.role === null ? 2 : 1);
  const day = dayKey();
  tx(() => {
    const ins = db
      .prepare(
        `INSERT OR IGNORE INTO equipo_matches (user_id, day, comp, rival_name, rival_crest, rival_user, me, them, gf, ga, rounds, coins)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(user.id, day, sim.comp.name, sim.rival.name, sim.rival.crest, sim.rival.user ? 1 : 0, sim.me, sim.rival.strength, sim.gf, sim.ga, JSON.stringify(sim.rounds), coins);
    if (!ins.changes) throw new UserError("Hoy ya has competido. Mañana, otra competición.");
    if (coins > 0) {
      const note = `${r === "win" ? "Victoria" : r === "draw" ? "Empate" : "Derrota"} ${sim.gf}-${sim.ga} en ${sim.comp.name} contra ${sim.rival.name}`;
      db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'equipo', ?, ?)").run(user.id, coins, day, note);
    }
  });
  // Sin revalidar aquí: la página se refresca al acabar la animación, para no destripar el resultado
  return { duel: todayDuel(user.id)!, balance: balanceOf(user.id) };
}

export async function saveEquipo(...args: Parameters<typeof saveEquipoImpl>) {
  return guard(saveEquipoImpl, args);
}
export async function playDuel(...args: Parameters<typeof playDuelImpl>) {
  return guard(playDuelImpl, args);
}
