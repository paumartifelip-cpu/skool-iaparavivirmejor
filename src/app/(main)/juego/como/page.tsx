import Link from "next/link";
import { requireUser } from "@/lib/auth/auth";
import { schoolHasTests } from "@/lib/rewards/holo";
import { ATTACKS_PER_DAY, DECAY_AFTER_DAYS, DEFEND_HOURS, QUESTIONS, WIN_FREE, WIN_FREE_NEW } from "@/lib/game/vm-rules";

export const metadata = { title: "Cómo se juega" };

/** Las reglas de La vuelta al mundo en una página, con frases cortas. */
export default async function ComoPage() {
  await requireUser();
  const hasTests = await schoolHasTests();
  const steps: [string, string, string[]][] = [
    ["🌍", "El objetivo", ["Hay 4 equipos. Cada uno quiere pintar el mundo de su color.", "Todo el mundo está en juego. Cuanta menos gente juega, menos victorias pide cada país."]],
    [
      "⚔️",
      "Jugar una partida",
      [
        "Toca un país en el mapa y dale a Atacar.",
        `Respondes ${QUESTIONS} preguntas, de una en una, con 20 segundos cada una. Cuanto antes aciertas, más puntos.`,
        "Las preguntas salen de las lecciones que ya has hecho, y una de la siguiente. Cuanto más aprendes, más fácil.",
        `Ganas si aciertas ${WIN_FREE} de ${QUESTIONS} (${WIN_FREE_NEW} tu primera semana). Tienes ${ATTACKS_PER_DAY} partidas al día.`,
      ],
    ],
    [
      "🚩",
      "Ganar un país",
      [
        "Cada país pide un número de victorias: los pequeños pocas, los grandes más.",
        "Las victorias de todo tu equipo se suman. Cuando llegáis al número, el país es vuestro.",
        "Al tocar un país ves cuántas victorias faltan.",
      ],
    ],
    [
      "🛡️",
      "Retar y defender",
      [
        "Cuando se abre en tus Primeros pasos, puedes retar países de otros equipos.",
        `Alguien de ese equipo tiene ${DEFEND_HOURS} horas para responder las mismas preguntas. Gana quien saque más puntos.`,
        "Cada lección que hacéis hace que haga falta una victoria más para quitaros un país.",
        `Si nadie del equipo hace una lección en ${DECAY_AFTER_DAYS} días, vuestros países pierden defensa cada noche (el mapa te avisa antes).`,
      ],
    ],
    [
      "🃏",
      "Personajes",
      [
        "Llevas 5. Sus habilidades te ayudan mientras juegas: quitar una respuesta mala, más segundos, que la última valga doble…",
        "Cada personaje tiene su escalera: Normal → Oro → Icono.",
        hasTests
          ? "Sube a Oro aprobando todos los tests de su curso (o con copias). A Icono, con copias o con mucha suerte en un sobre."
          : "Sube a Oro y a Icono juntando copias repetidas (o con mucha suerte en un sobre).",
      ],
    ],
    [
      "🎯",
      "Lo que importa",
      [
        "Tu pasaporte: tu nivel del 01 al 100. Sube aprendiendo y jugando, y cada nivel trae un premio.",
        "Tus monedas: para la tienda. Nunca dinero real.",
        "La escalera de cada personaje.",
      ],
    ],
  ];
  return (
    <div className="space-y-14">
      <div>
        <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45">Cómo se juega</p>
        <h1 className="mt-2 text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[56px]">La vuelta al mundo</h1>
        <p className="mt-3 max-w-[620px] text-[18px] text-white/65">Aprende en los cursos, responde preguntas y conquista el mundo con tu equipo.</p>
      </div>

      {/* Para quien no quiere leer todo: lo mínimo para jugar. El resto es opcional. */}
      <section className="rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10 sm:p-8">
        <h2 className="text-[24px] font-semibold tracking-[-0.02em]">✅ Lo único que necesitas saber</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-6 text-[17px] leading-relaxed text-white/80">
          <li>Haz lecciones en Cursos: las preguntas del juego salen de ahí.</li>
          <li>Toca un país del mapa y responde {QUESTIONS} preguntas. Si aciertas, ayudas a tu equipo a ganarlo.</li>
          <li>Ganas monedas y personajes. Gástalos en la tienda cuando quieras.</li>
        </ol>
        <p className="mt-4 text-[15px] text-white/55">
          Todo lo demás (puzles, ciudades, habilidades…) es opcional y se va abriendo poco a poco con los Primeros pasos. Puedes jugar sin usarlo.
        </p>
      </section>

      <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
        {steps.map(([e, t, lines]) => (
          <section key={t}>
            <h2 className="flex items-center gap-3 text-[24px] font-semibold tracking-[-0.02em]">
              <span className="text-[28px]">{e}</span> {t}
            </h2>
            <ul className="mt-3 space-y-2 text-[16px] leading-relaxed text-white/70">
              {lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="text-center text-[16px] text-white/60">
        Lo que se va abriendo está en{" "}
        <Link href="/juego/objetivos" className="font-semibold text-white underline underline-offset-4">
          Objetivos → Primeros pasos
        </Link>
        .
      </p>

      <p className="text-center">
        <Link href="/juego" className="vm-white inline-block rounded-full px-8 py-3.5 text-[17px] font-semibold">
          Ir al mapa
        </Link>
      </p>
    </div>
  );
}
