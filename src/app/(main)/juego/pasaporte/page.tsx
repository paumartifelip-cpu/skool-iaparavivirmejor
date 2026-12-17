import { requireUser } from "@/lib/auth/auth";
import { passportView } from "@/lib/game/passport";
import { ACTIVE_WEEK_DAYS, XP } from "@/lib/game/vm-rules";
import { type PassData } from "@/components/game/pasaporte/comun";
import PasaporteCamino from "@/components/game/pasaporte/Camino";

export const metadata = { title: "Tu pasaporte" };

/** Colores claros para lo que hay dentro (el tema oscuro del juego los cambia por blancos). */
const LIGHT = {
  background: "#f2f2f6",
  color: "#14161f",
  "--color-page": "#f2f2f6",
  "--color-ink": "#1f1f1f",
  "--color-ink-2": "#444746",
  "--color-mute": "#747775",
  "--color-line": "#dde3ea",
} as React.CSSProperties;

/**
 * Tu pasaporte (Pau, 17-12-2026, propuesta A): lo primero es el camino de niveles, con muy poco texto.
 * «Cómo se ganan Paúntos» va en un botón que abre una hoja, y la semana activa es una tira pequeña.
 */
export default async function PasaportePage() {
  const user = await requireUser();
  const admin = user.role === "admin";
  const p = await passportView(user.id);
  const d: PassData = {
    levels: p.levels,
    level: p.level,
    top: p.top,
    pct: p.pct,
    left: p.left,
    ready: p.ready,
    admin,
    week: p.week,
    weekDays: ACTIVE_WEEK_DAYS,
    weekDone: p.weekDone,
    weekXp: XP.week,
    me: { name: user.name, avatar: user.avatar, frame: user.frame },
    how: [
      { icon: "b-aprender", what: "Haz una lección", n: XP.lesson },
      { icon: "o-trofeo", what: "Gana una partida", n: XP.win + XP.played },
      { icon: "b-jugar", what: "Juega una partida", n: XP.played },
      { icon: "b-calendario", what: "Entra cada día", n: XP.day },
      { icon: "o-sobre", what: `Aprende ${ACTIVE_WEEK_DAYS} días en una semana`, n: XP.week },
      { icon: "o-pauntos", what: "Te dan un Paúnto en la comunidad", n: XP.given },
      { icon: "b-comunidad", what: "Compartes una publicación fuera", n: XP.share },
    ],
  };
  return (
    // En claro, aunque el resto del Juego sea oscuro. Los fondos van en «style» porque el tema oscuro (.game-dark) cambia bg-white.
    <div className="relative left-1/2 -mb-8 w-screen -translate-x-1/2 max-sm:-mb-28 md:-mb-10" style={LIGHT}>
      <style>{"@keyframes pp-bote{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}"}</style>
      <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-8 max-sm:px-4 max-sm:pb-28 max-sm:pt-4">
        <PasaporteCamino d={d} />
      </div>
    </div>
  );
}
