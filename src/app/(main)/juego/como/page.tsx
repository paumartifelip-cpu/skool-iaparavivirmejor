import Link from "next/link";
import { requireUser } from "@/lib/auth/auth";
import EggOnView from "@/components/layout/EggOnView";
import Bola, { type BolaName } from "@/components/ui/Bola";
import { GOALS } from "@/lib/game/game-path";
import { CHEST_HOURS } from "@/lib/rewards/coins";
import { ATTACKS_PER_DAY, DEFEND_HOURS, GAME_CHARACTERS, QUESTION_MS, QUESTIONS, TEAMS, WIN_FREE, charImage } from "@/lib/game/vm-rules";
import Reglas, { GUIDED_QUESTIONS } from "./Reglas";

export const metadata = { title: "Cómo se juega" };

/*
 * Cómo se juega (Pau, 17-12-2026: propuesta A, en claro). Arriba, el juego en pasos numerados con un dibujo
 * y una línea cada uno; debajo, todas las reglas con todos los números, plegadas (Reglas.tsx).
 * Cada número sale de las mismas constantes que usa el juego: si cambia una regla, la página cambia sola.
 * Va en claro, sobre azul muy suave: <i data-game-claro="azul"> lo leen los estilos de globals.css.
 */

type Paso = { id: string; icono: BolaName | null; img?: string; titulo: string; linea: string };

const secs = QUESTION_MS / 1000;
const teams = Object.values(TEAMS).map((t) => t.name);
const retos = GOALS.find((g) => g.opens === "retos")!;
const oro = GAME_CHARACTERS.find((c) => c.tier === "oro") ?? GAME_CHARACTERS[0];

/** El juego, en orden, como lo vive un alumno nuevo (bienvenida y Primeros pasos). Tocar un paso abre su regla. */
const PASOS: Paso[] = [
  { id: "equipos", icono: "b-equipo", titulo: "Te toca un equipo", linea: `${teams.slice(0, -1).join(", ")} o ${teams.at(-1)}. Juntos os repartís el mapa.` },
  { id: "partida", icono: "b-mapa", titulo: "Toca un país gris y pulsa Atacar", linea: `El primero es de práctica: ${GUIDED_QUESTIONS} preguntas y lo ganas seguro.` },
  { id: "libres", icono: "o-ataque", titulo: `Responde ${QUESTIONS} preguntas`, linea: `${secs} segundos cada una. Acierta ${WIN_FREE} y ganas. ${ATTACKS_PER_DAY} ataques al día.` },
  { id: "libres", icono: "o-trofeo", titulo: "Conquistad países juntos", linea: "Las victorias de tu equipo se suman. Al llegar al número, el país es vuestro." },
  { id: "sobres", icono: "o-sobre", titulo: "Abre tu sobre", linea: "En la Tienda. Trae un personaje del juego." },
  { id: "personajes", icono: null, img: charImage(oro), titulo: "Ponlo en tu equipo", linea: "Cada personaje tiene una habilidad. Solo ayudan los que llevas puestos." },
  { id: "resumen", icono: "b-aprender", titulo: "Haz lecciones", linea: "Las preguntas salen de ahí. Y cada lección defiende vuestros países." },
  { id: "retos", icono: "o-escudo", titulo: "Reta y defiende", linea: `Tras ${retos.need ?? 3} lecciones, ataca países de otros equipos. Si te retan, tienes ${DEFEND_HOURS} h para defender.` },
  { id: "temporadas", icono: "b-premios", titulo: "Ganad la temporada", linea: "Cada 13 semanas gana el equipo con más países. Premio para todos los que jugaron." },
];

/** Lo que va pasando cada día, aparte de las partidas. */
const CADA_DIA: { id: string; icono: BolaName; titulo: string; linea: string }[] = [
  { id: "monedas", icono: "o-monedas", titulo: "Monedas", linea: "Por jugar y aprender. Del juego, no dinero real." },
  { id: "racha", icono: "o-racha", titulo: "Racha", linea: "Sube cada día que entras en la escuela." },
  { id: "pasaporte", icono: "pasaporte", titulo: "Pasaporte", linea: "Tu nivel. Cuanto más alto, más premios." },
  { id: "tienda", icono: "o-cofre", titulo: "Cofre gratis", linea: `Cada ${CHEST_HOURS} horas, en la Tienda.` },
];

const CARD = "rounded-[24px] bg-white ring-1 ring-[#14161f]/[.08] shadow-[0_1px_2px_rgba(20,22,31,.05)]";

export default async function ComoPage() {
  await requireUser();
  return (
    <div className="game-light-zone mx-auto max-w-[1040px] space-y-12 pb-10 text-[#14161f]">
      <i data-game-claro="azul" hidden />
      <header>
        <h1 className="text-[34px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[52px]">Cómo se juega</h1>
        <p className="mt-2 text-[18px] text-[#4a5163]">En {PASOS.length} pasos. Toca uno para ver más.</p>
      </header>

      <ol className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {PASOS.map((p, i) => (
          <li key={p.titulo}>
            <a href={`#${p.id}`} className={`${CARD} flex h-full items-center gap-4 p-4 hover:ring-[#14161f]/25 sm:flex-col sm:items-start sm:p-5`}>
              <span className="relative shrink-0">
                {p.icono ? (
                  <Bola name={p.icono} size={72} />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.img} alt="" className="mx-2 h-[72px] w-14 rounded-2xl object-cover" />
                )}
                {/* El número, en un círculo oscuro con el número en blanco: se lee sin depender del color */}
                <span className="absolute -left-1.5 -top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#14161f] text-[17px] font-bold text-white ring-2 ring-white">
                  {i + 1}
                </span>
              </span>
              <span className="min-w-0">
                <span className="block text-[19px] font-semibold leading-tight">{p.titulo}</span>
                <span className="mt-1 block text-[16px] leading-snug text-[#4a5163]">{p.linea}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>

      <Link href="/juego" className="flex min-h-14 items-center justify-center rounded-full bg-[#14161f] px-8 text-[18px] font-semibold text-white hover:bg-black sm:mx-auto sm:w-fit">
        Jugar ahora
      </Link>

      <section>
        <h2 className="text-[22px] font-semibold tracking-[-0.01em]">Y cada día</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CADA_DIA.map((c) => (
            <a key={c.titulo} href={`#${c.id}`} className={`${CARD} flex flex-col items-start gap-2 p-4 hover:ring-[#14161f]/25`}>
              <Bola name={c.icono} size={48} />
              <span className="text-[17px] font-semibold leading-tight">{c.titulo}</span>
              <span className="text-[16px] leading-snug text-[#4a5163]">{c.linea}</span>
            </a>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-[22px] font-semibold tracking-[-0.01em]">Todas las reglas</h2>
        <p className="mt-1 text-[16px] text-[#4a5163]">Con todos los números. Toca una para abrirla.</p>
        <div className={`${CARD} mt-4 px-4 sm:px-6`}>
          <Reglas />
        </div>
      </section>
      <EggOnView code="normas" fx={["📜", "✅", "🎓"]} />
    </div>
  );
}
