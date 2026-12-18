import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth/auth";
import { ACHIEVEMENTS, earnedAchievements, statsOf, streakOf } from "@/lib/rewards/achievements";
import { balanceOf, chestReadyAt, rescueOffer } from "@/lib/rewards/coins";
import { dailyState, weeklyState } from "@/lib/rewards/quests";
import { pathOf } from "@/lib/game/game-path";
import { rankView } from "@/lib/game/game-rank";
import { goalsOf } from "@/lib/game/objectives";

/**
 * Todo lo que enseñan las páginas de Objetivos (resumen, primeros pasos, misiones, cofre, racha y logros).
 * Una sola consulta por petición (cache), aunque la use la cabecera y el cuerpo a la vez.
 */
export const objetivosOf = cache(async () => {
  const user = await requireUser();
  const admin = user.role === "admin";
  const [goals, rank, streak, path, chest, rescue, coins, daily, weekly, stats, earnedRows] = await Promise.all([
    goalsOf(user.id),
    rankView(user.id),
    streakOf(user.id),
    pathOf(user),
    chestReadyAt(user.id),
    rescueOffer(user.id),
    balanceOf(user.id),
    dailyState(user.id),
    weeklyState(user.id),
    statsOf(user.id),
    earnedAchievements(user.id),
  ]);
  const earned = new Map(earnedRows.map((e) => [e.code, e.earned_at]));
  const current = admin ? undefined : goals.find((g) => g.state === "reclamar" || g.state === "ahora");
  const doneCount = goals.filter((g) => g.state === "hecho").length;
  // El rescate se paga en la tienda; el cofre y las misiones llegan el 4.º día de juego, y los logros más tarde (game-path.ts, OPEN_DAY).
  const shop = path.find((s) => s.id === "tienda");
  const shopOpen = admin || !shop || shop.state === "open";
  const shopStep = shop ? shop.goalIndex + 1 : 0;
  const step = (id: string) => path.find((s) => s.id === id);
  const closedWhen = (id: string) => {
    const s = step(id);
    return admin || !s || s.state === "open" ? null : (s.wait ?? "Se abre jugando unos días más.");
  };
  const hoyClosed = closedWhen("hoy");
  const logrosClosed = closedWhen("logros");
  const chestReady = !hoyClosed && !chest;
  const canRescue = shopOpen && !!rescue;
  const missionsDone = daily.quests.filter((q) => q.done >= q.goal).length;

  // Lo primero que conviene hacer ahora: una frase, adónde lleva y el texto del botón.
  const next =
    current?.state === "reclamar"
      ? { text: "Tienes un premio de los Primeros pasos listo para reclamar.", href: "/juego/objetivos/pasos", go: "Reclamar premio" }
      : chestReady
        ? { text: "Tu cofre gratis está listo. Ábrelo y gana monedas.", href: "/juego/objetivos/cofre", go: "Abrir el cofre" }
        : canRescue
          ? { text: "Ayer no entraste. Rescata tu racha antes de que se pierda.", href: "/juego/objetivos/racha", go: "Rescatar la racha" }
          : current
            ? current.wait
              ? { text: current.wait, href: "/juego", go: "Ir a jugar" }
              : { text: `Siguiente paso: ${current.goal}.`, href: "/juego/objetivos/pasos", go: "Ver el paso" }
            : !hoyClosed && !daily.complete
              ? { text: "Completa las misiones de hoy para abrir el cofre sorpresa.", href: "/juego/objetivos/misiones", go: "Ver las misiones" }
              : { text: "Lo de hoy está hecho. Juega una partida o haz una lección más.", href: "/juego", go: "Ir a jugar" };

  return {
    user,
    admin,
    goals,
    current,
    doneCount,
    rank,
    streak,
    chest,
    rescue,
    coins,
    daily,
    weekly,
    stats,
    earned,
    achievementsTotal: ACHIEVEMENTS.length,
    shopOpen,
    shopStep,
    hoyClosed,
    logrosClosed,
    chestReady,
    canRescue,
    missionsDone,
    next,
  };
});
