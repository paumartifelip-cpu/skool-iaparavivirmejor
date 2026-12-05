import Link from "next/link";
import VmNav from "@/components/vm/VmNav";
import { requireUser } from "@/lib/auth";
import { balanceOf } from "@/lib/coins";
import { ensureMember, unlocksOf } from "@/lib/vm";
import { ATTACKS_PER_DAY, DEFEND_HOURS, QUESTIONS, WIN_FREE, WIN_FREE_NEW } from "@/lib/vm-rules";

export const metadata = { title: "Cómo se juega" };

/** Las reglas de La vuelta al mundo en una página, con frases cortas. */
export default async function ComoPage() {
  const user = await requireUser();
  const team = ensureMember(user);
  const open = unlocksOf(user);
  const steps: [string, string, string[]][] = [
    ["🌍", "El objetivo", ["Hay 4 equipos. Cada uno quiere pintar el mundo de su color.", "Cada mes gana el equipo que más países ha conquistado ese mes."]],
    [
      "⚔️",
      "Atacar un país",
      [
        "Toca un país en el mapa y dale a Atacar.",
        `Respondes ${QUESTIONS} preguntas de los cursos, de una en una, con 20 segundos cada una. Cuanto antes aciertas, más puntos.`,
        `Ganas si aciertas ${WIN_FREE} de ${QUESTIONS} (${WIN_FREE_NEW} tu primera semana).`,
        `Tienes ${ATTACKS_PER_DAY} ataques al día.`,
      ],
    ],
    [
      "🚩",
      "Ganar un país",
      [
        "Cada país pide un número de victorias: los pequeños pocas, los grandes muchas.",
        "Las victorias de todo tu equipo se suman. Cuando llegáis al número, el país es vuestro.",
        "Quien da la última victoria se lleva 10 monedas extra.",
      ],
    ],
    [
      "🛡️",
      "Retar y defender",
      [
        "Después de 3 victorias puedes atacar países de otros equipos.",
        `Alguien de ese equipo tiene ${DEFEND_HOURS} horas para responder las mismas preguntas. Gana quien saque más puntos.`,
        "Si nadie defiende a tiempo, gana el que ataca.",
        "Cada lección que haces hace más fuerte un país de tu equipo.",
      ],
    ],
    [
      "🃏",
      "Personajes",
      [
        "Al acabar un curso consigues su personaje. Llevas 5 puestos.",
        "No ayudan en las preguntas: eso es cosa tuya. Ayudan en el mapa (más daño, más defensa, más tiempo para defender…).",
        "Cada personaje tiene versión Normal, Oro y Leyenda. Las Oro y Leyenda solo salen en sobres.",
      ],
    ],
    ["🎁", "Sobres y tienda", ["Ganas sobres al ganar ataques y al hacer lecciones.", "En la tienda vendes repetidos y compras sobres, copias y protectores de racha. Todo con monedas, nunca dinero real."]],
    [
      "🔥",
      "Rachas",
      [
        "Tu racha sube cada día que haces una lección o un ataque.",
        "Un protector de racha la salva si un día fallas.",
        "Racha con un compañero: invitas a alguien de tu equipo y sube cada día que jugáis los dos.",
      ],
    ],
    ["🏆", "Premios", ["Cada lunes, sobres para quien manda en cada continente.", "Cada mes, 3 sobres para todos los que han jugado en el equipo ganador."]],
  ];
  const unlocks: [boolean, string, string][] = [
    [open.libres, "Atacar países libres", "desde el primer día"],
    [open.racha, "Racha", "al día siguiente de empezar"],
    [open.tienda, "Tienda", "cuando tu equipo gana un país en el que has ayudado"],
    [open.retos, "Retar a otros equipos", "tras 3 victorias"],
    [open.personajes, "Personajes y sobres", "al acabar tu primer curso"],
    [open.social, "Regalos y racha con un compañero", "a los 7 días de jugar"],
  ];
  return (
    <div className="space-y-14">
      <VmNav current="como" team={team} coins={balanceOf(user.id)} shop={open.tienda} cards={open.personajes} />
      <div>
        <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45">Cómo se juega</p>
        <h1 className="mt-2 text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[56px]">La vuelta al mundo</h1>
        <p className="mt-3 max-w-[620px] text-[18px] text-white/65">Aprende en los cursos, responde preguntas y conquista el mundo con tu equipo.</p>
      </div>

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

      <section>
        <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Lo que se va abriendo</p>
        <ul className="mt-4 divide-y divide-white/10">
          {unlocks.map(([ok, t, when]) => (
            <li key={t} className="flex items-center justify-between gap-4 py-3 text-[16px]">
              <span className={ok ? "" : "text-white/55"}>
                {ok ? "✅" : "🔒"} {t}
              </span>
              <span className="text-right text-[14px] text-white/45">{ok ? "Abierto" : when}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-center">
        <Link href="/juego" className="vm-white inline-block rounded-full px-8 py-3.5 text-[17px] font-semibold">
          Ir al mapa
        </Link>
      </p>
    </div>
  );
}
