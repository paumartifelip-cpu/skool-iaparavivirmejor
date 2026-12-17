import GoalCard from "@/components/game/objetivos/GoalCard";
import { Plegable } from "@/components/game/Movil";
import ObjPage, { BLUE, BLUE_SOFT, BlockTitle, Card, Figure, GREEN, GREEN_SOFT, INK, LINE, MUTE } from "@/components/game/objetivos/ObjPage";
import { objetivosOf } from "@/lib/game/objetivos-data";

export const metadata = { title: "Primeros pasos" };

/** Primeros pasos: el paso que toca, grande, y debajo la lista entera en orden. */
export default async function PasosPage() {
  const o = await objetivosOf();
  return (
    <ObjPage
      title="Primeros pasos"
      text="El juego se aprende paso a paso. Cada paso te enseña una cosa, te da un premio y abre la siguiente parte del juego."
      emoji="🧭"
      bola="o-ataque"
      accent="linear-gradient(155deg,#0a84ff,#0051d5)"
      aside={<Figure value={`${o.doneCount}/${o.goals.length}`} label="Pasos hechos" />}
    >
      {o.current ? (
        <GoalCard goal={o.current} total={o.goals.length} />
      ) : (
        <Card className="p-7 max-sm:p-5" tone={GREEN_SOFT}>
          <p className="text-[22px] font-semibold" style={{ color: GREEN }}>
            {o.admin ? "Como administrador lo tienes todo abierto." : "Has hecho todos los Primeros pasos. Tienes el juego entero abierto."}
          </p>
        </Card>
      )}

      <section className="mt-12 max-sm:mt-4">
        <Plegable plain thin title="Todos los pasos" note={`${o.doneCount} de ${o.goals.length} hechos`}>
        <div className="max-sm:hidden"><BlockTitle right={`${o.doneCount} de ${o.goals.length}`}>Todos los pasos</BlockTitle></div>
        <Card className="overflow-hidden">
          <ol>
            {o.goals.map((g, i) => {
              const done = g.state === "hecho";
              const now = g === o.current;
              return (
                <li key={g.id} className="flex items-center gap-5 px-6 py-5 max-sm:gap-4 max-sm:px-4 max-sm:py-4" style={{ borderTop: i ? `1px solid ${LINE}` : undefined, background: now ? BLUE_SOFT : undefined }}>
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[15px] font-semibold tabular-nums"
                    style={done ? { background: GREEN_SOFT, color: GREEN } : now ? { background: BLUE, color: "#fff" } : { background: "#eef2f8", color: MUTE }}
                  >
                    {done ? "✓" : g.n}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-semibold" style={{ color: done ? MUTE : INK }}>
                      {g.goal}
                    </p>
                    <p className="mt-0.5 text-[14px]" style={{ color: MUTE }}>
                      Premio: {g.rewardText}
                      {g.opensName && <span className="max-sm:hidden"> · Abre: {g.opensName}</span>}
                    </p>
                  </div>
                  <span className="hidden shrink-0 text-[13px] font-semibold sm:block" style={{ color: done ? GREEN : now ? BLUE : MUTE }}>
                    {done ? "Hecho" : now ? (g.state === "reclamar" ? "Premio listo" : "Ahora") : "Pendiente"}
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>
        <p className="mt-4 text-[14px] max-sm:hidden" style={{ color: MUTE }}>
          Lo que se abre no se vuelve a cerrar. Los pasos se hacen en orden.
        </p>
        </Plegable>
      </section>
    </ObjPage>
  );
}
