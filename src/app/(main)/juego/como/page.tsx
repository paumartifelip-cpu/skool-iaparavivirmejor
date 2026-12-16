import { EGG_REWARDS } from "@/lib/game/streak-egg";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth/auth";
import EggOnView from "@/components/layout/EggOnView";
import { Plegable } from "@/components/game/Movil";
import { WELCOME_COINS, WELCOME_DAYS } from "@/lib/game/game-rules";
import { GOALS, PATH } from "@/lib/game/game-path";
import { rewardText } from "@/lib/game/objectives";
import { MAX_PROTECTORS, PACK_PRICE, PROTECTOR_PRICE } from "@/lib/game/vm-cards";
import {
  ABILITIES,
  EXCLUSIVE_CHARACTERS,
  SEASON_AWARD_REPEAT,
  SEASON_AWARDS,
  SEASON_PRIZES,
  SEASON_START,
  ACTIVE_DAYS,
  ALBUM_BANDS,
  ALBUM_DAY_MAX,
  COURSE_PACK_COINS,
  COURSE_PACKS_WEEK,
  ALBUM_MAX_DAYS,
  ATTACKS_PER_DAY,
  BIG_PACK,
  ACTIVE_WEEK_DAYS,
  WALL_OVER,
  BAND_NAME,
  bandOf,
  CHAR_PRICE,
  DAILY_LESSON_COINS,
  DAILY_WIN_COINS,
  DEAL_OFF,
  DEALS,
  DECAY_AFTER_DAYS,
  DEFEND_HOURS,
  EXTRA_ATTACK_PRICE,
  FULL_PLAYERS,
  GAME_CHARACTERS,
  GOLD_PACK_PRICE,
  HOME_X,
  KIND_COLOR,
  KIND_HINT,
  KIND_NAME,
  LEVEL_COST_CAP,
  LEVEL_FRAMES,
  LEVEL_MAX,
  MAX_DAMAGE,
  LEADER_GAP,
  MAX_DEF,
  MAX_EXTRA_BUY,
  MAX_OPEN_RETOS,
  MAX_PENDING_DEFENSES,
  MAX_ACTIVE_CARDS,
  SQUAD_SLOTS,
  NEW_DAYS,
  PACK_TIER_ODDS,
  PITY,
  PRIZE,
  QUESTION_MS,
  QUESTIONS,
  RESCUE_HOURS,
  REVENGE_HOURS,
  SHARE_DAILY,
  TEAMS,
  TIER_ORDER,
  TIERS,
  WIN_FREE,
  WIN_FREE_NEW,
  XP,
  abilityText,
  charImage,
  priceOf,
  levelPrize,
  levelXp,
  prizeMult,
  scaled,
  sentence,
  type AbilityKind,
} from "@/lib/game/vm-rules";
import { CHEST_HOURS, CHEST_PRIZES, RESCUE_PRICE } from "@/lib/rewards/coins";
import { WEEKLY_REWARD } from "@/lib/rewards/quests";
import { DAILY_CHEST, EARN, QUIZ_PASS, XP_PASS, XP_PERFECT } from "@/lib/rewards/earn-rules";
import { ACHIEVEMENTS } from "@/lib/rewards/achievements";

export const metadata = { title: "Cómo se juega" };

/*
 * Las reglas de La vuelta al mundo, todas, en una página.
 * Cada número sale de las mismas constantes que usa el juego (vm-rules, coins, earn-rules…):
 * si cambia una regla, la página cambia sola. Si se añade una regla nueva, se añade aquí también.
 */

const n = (x: number) => x.toLocaleString("es-ES");
const SIZES = ["", "Pequeño", "Mediano", "Grande", "Muy grande", "Enorme"];
const KINDS: AbilityKind[] = ["partida", "atacar", "defender", "premios", "pique"];

const TOC: [string, string][] = [
  ["resumen", "Lo esencial"],
  ["equipos", "Los equipos"],
  ["partida", "Una partida"],
  ["ataques", "Cuántas veces puedes jugar"],
  ["libres", "Países libres"],
  ["retos", "Retar y defender"],
  ["mapa", "Continentes"],
  ["temporadas", "Las temporadas"],
  ["monedas", "Cuántas monedas ganas"],
  ["tienda", "La tienda"],
  ["sobres", "Los sobres"],
  ["personajes", "Los personajes"],
  ["habilidades", "Las habilidades"],
  ["pasaporte", "Tu pasaporte (niveles)"],
  ["pasos", "Primeros pasos"],
  ["racha", "La racha"],
  ["album", "El álbum de los cursos"],
  ["mas", "Más cosas"],
];

/** Cada apartado de las reglas. En el móvil está plegado: se abre al tocarlo (o si el enlace apunta a él). */
function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-[26px] bg-white/[.05] p-6 ring-1 ring-white/10 max-sm:rounded-none max-sm:bg-transparent max-sm:p-0 max-sm:ring-0 sm:p-8">
      <Plegable id={id} icon={ICON[id]} title={title} dark>
        <h2 className="text-[26px] font-semibold tracking-[-0.02em] max-sm:hidden">{title}</h2>
        <div className="mt-4 space-y-3 text-[16.5px] leading-relaxed text-white/75 max-sm:mt-0 max-sm:px-1 max-sm:pb-4 max-sm:leading-normal max-sm:text-white/85">{children}</div>
      </Plegable>
    </section>
  );
}

const ICON: Record<string, string> = {
  resumen: "⭐",
  equipos: "🤝",
  partida: "❓",
  ataques: "⚔️",
  libres: "🗺️",
  retos: "🛡️",
  mapa: "🌍",
  temporadas: "🏆",
  monedas: "🪙",
  tienda: "🛒",
  sobres: "🎁",
  personajes: "🃏",
  habilidades: "✨",
  pasaporte: "🛂",
  pasos: "🧭",
  racha: "🔥",
  album: "📗",
  mas: "➕",
};

/** El juego en 4 pasos muy cortos (solo en el móvil, arriba del todo). */
const PASOS: [string, string][] = [
  ["📘", "Haz una lección"],
  ["🌍", "Toca un país del mapa"],
  ["❓", `Responde ${QUESTIONS} preguntas`],
  ["🏆", "Gana premios"],
];

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-6 marker:text-white/35">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-2xl ring-1 ring-white/10">
      <table className="w-full text-left text-[15px]">
        <thead className="bg-white/[.06] text-white/60">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-2.5 font-medium max-sm:px-2 max-sm:text-[16px] max-sm:leading-tight">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-white/[.07]">
              {r.map((c, j) => (
                <td key={j} className="px-4 py-2.5 text-white/80 max-sm:px-2 max-sm:text-[16px] max-sm:leading-snug">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const B = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-white">{children}</strong>;

export default async function ComoPage() {
  await requireUser();
  const secs = QUESTION_MS / 1000;
  const levelsShown = [1, 5, 10, 25, 50, 75, 100];
  const prizeLevels = [1, 2, 3, 5, 7, 10, 13, 15, 17, 20, 50, 100];
  const teamNames = Object.values(TEAMS).map((t) => t.name);
  const chestCoins = CHEST_PRIZES.find((p) => p.kind === "monedas")!;
  const firstFrame = Math.min(...Object.values(LEVEL_FRAMES));

  return (
    <div className="space-y-10 max-sm:space-y-2.5">
      <div className="pb-3 sm:hidden">
        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.03em]">Cómo se juega</h1>
        <ol className="mt-2.5 overflow-hidden rounded-[22px] bg-white/[.07] ring-1 ring-white/12">
          {PASOS.map(([icon, t], i) => (
            <li key={t} className={`flex min-h-10 items-center gap-3 px-4 py-1 text-[17px] font-semibold leading-tight ${i ? "border-t border-white/10" : ""}`}>
              <span className="w-8 shrink-0 text-center text-[24px] leading-none" aria-hidden>
                {icon}
              </span>
              {i + 1}. {t}
            </li>
          ))}
        </ol>
        <Link href="/juego" className="vm-white mt-3 flex min-h-14 items-center justify-center rounded-full px-5 text-[17px] font-bold">
          Jugar ahora
        </Link>
        <h2 className="mt-7 text-[20px] font-bold">Todas las reglas</h2>
      </div>
      <div className="max-sm:hidden">
        <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45">Cómo se juega</p>
        <h1 className="mt-2 text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[56px]">La vuelta al mundo</h1>
        <p className="mt-3 max-w-[640px] text-[18px] text-white/65">
          Todas las reglas, con todos los números. Aprende en los cursos, responde preguntas y conquista el mundo con tu equipo.
        </p>
      </div>

      <nav className="max-sm:hidden rounded-[26px] bg-white/[.04] p-5 ring-1 ring-white/10">
        <p className="text-[13px] font-medium uppercase tracking-[.18em] text-white/45">En esta página</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {TOC.map(([id, t]) => (
            <a key={id} href={`#${id}`} className="rounded-full bg-white/[.07] px-3.5 py-1.5 text-[14.5px] text-white/80 ring-1 ring-white/10 hover:bg-white/[.12]">
              {t}
            </a>
          ))}
        </div>
      </nav>

      <Section id="resumen" title="Lo esencial">
        <ol className="list-decimal space-y-2 pl-6">
          <li>Haz lecciones en Cursos: las preguntas del juego salen de ahí.</li>
          <li>
            Debajo de cada lección hay un <B>test de 10 preguntas</B>. Acierta {Math.round(QUIZ_PASS * 10)} y la lección queda <B>completada</B>. Si fallas una pregunta no se dice cuál era la buena: al final ves tu nota. Si suspendes, repasa la lección y podrás repetirlo a los 3 minutos, las veces que quieras. Completa todas las lecciones de un curso y consigues su <B>personaje</B>. Las lecciones que aún no tienen test se completan con el botón «Completar».
          </li>
          <li>
            Toca un país del mapa y responde {QUESTIONS} preguntas. Si aciertas, ayudas a tu equipo a ganarlo.
          </li>
          <li>Ganas monedas, sobres y personajes. Los personajes tienen habilidades que te ayudan a jugar.</li>
        </ol>
        <p className="text-white/55">
          Todo lo demás se va abriendo poco a poco con los{" "}
          <Link href="/juego/objetivos" className="text-white underline underline-offset-4">
            Primeros pasos
          </Link>
          . Puedes jugar sin usarlo. Las monedas son del juego: nunca son dinero real.
        </p>
      </Section>

      <Section id="equipos" title="Los equipos">
        <List
          items={[
            <>
              Hay {teamNames.length} equipos: {teamNames.join(", ")}. Cada uno quiere pintar el mundo de su color.
            </>,
            "Te toca equipo la primera vez que entras al juego: el que tenga menos gente activa, para que estén igualados.",
            "Todo lo que ganas en el mapa suma para tu equipo. Lo que ganas en monedas y personajes es tuyo.",
          ]}
        />
      </Section>

      <Section id="partida" title="Una partida">
        <List
          items={[
            <>
              Tocas un país y le das a <B>Atacar</B>. Respondes <B>{QUESTIONS} preguntas</B>, de una en una, con <B>{secs} segundos</B> cada una.
            </>,
            "Las preguntas salen de las lecciones que ya has hecho (y alguna de la siguiente que te toca). Cuanto más aprendes, más fácil.",
            <>
              Cada acierto da <B>100 puntos</B> y hasta <B>50 más</B> por rapidez: cuanto antes contestas, más puntos. Un fallo, o que se acabe el tiempo, da 0.
            </>,
            "Los puntos importan en los retos (gana quien más puntos saca). En los países libres importan los aciertos.",
          ]}
        />
      </Section>

      <Section id="ataques" title="Cuántas veces puedes jugar">
        <List
          items={[
            <>
              Tienes <B>{ATTACKS_PER_DAY} ataques al día</B>. Se renuevan cada día.
            </>,
            <>
              En la tienda puedes comprar <B>ataques extra</B> ({EXTRA_ATTACK_PRICE} monedas cada uno, hasta {MAX_EXTRA_BUY} al día).
            </>,
            <>
              Los personajes con <B>Ataque extra</B> te dan más ataques cada día, y los de <B>Contraataque</B> te dan ataques de más cuando ganas una defensa.
            </>,
            <>Puedes tener como mucho {MAX_OPEN_RETOS} retos esperando respuesta a la vez.</>,
          ]}
        />
      </Section>

      <Section id="libres" title="Países libres">
        <p>Un país libre es uno gris: no es de ningún equipo.</p>
        <List
          items={[
            <>
              Para ganar la partida tienes que acertar <B>{WIN_FREE} de {QUESTIONS}</B> (tu primera semana, los primeros {NEW_DAYS} días, solo {WIN_FREE_NEW}).
            </>,
            "Cada país pide un número de victorias para ser vuestro. Las victorias de todo tu equipo se suman. Cuando llegáis al número, el país es vuestro.",
            "Al tocar un país ves cuántas victorias lleva tu equipo y cuántas faltan.",
            <>
              Una victoria normal cuenta como 1. Algunas habilidades (Golpe, Doble, Dado, Revancha) hacen que cuente más, pero nunca más de {MAX_DAMAGE}. <B>Contra el líder:</B> si retas un país del equipo que va primero en el mapa y os saca {LEADER_GAP} países o más, cada victoria cuenta 1 más. Así ningún equipo se escapa solo.
            </>,
            "Quien da la victoria que completa el país se lleva el premio del golpe final.",
          ]}
        />
        <p>Victorias que pide cada país cuando el juego está lleno:</p>
        <Table
          head={["Tamaño del país", "Victorias", `España y Latinoamérica (×${HOME_X})`]}
          rows={MAX_DEF.slice(1).map((v, i) => [SIZES[i + 1], v, v * HOME_X])}
        />
        <p className="text-white/55">
          Esto es con {FULL_PLAYERS} o más jugadores activos. Con menos gente, cada país pide menos (como poco un 10 % y nunca menos de 1 victoria), para que el mapa se llene igual.
        </p>
      </Section>

      <Section id="retos" title="Retar y defender">
        <p>Retar es atacar un país que ya es de otro equipo. Se abre en los Primeros pasos.</p>
        <List
          items={[
            "Juegas tus preguntas y sacas tus puntos.",
            <>
              Alguien del equipo dueño tiene <B>{DEFEND_HOURS} horas</B> para <B>defender</B>: responder las mismas preguntas. Le llega un aviso.
            </>,
            <>
              Gana quien saque <B>más puntos</B>. Si empatan, gana quien defiende. Si nadie defiende a tiempo, gana quien ataca.
            </>,
            <>
              En las últimas {RESCUE_HOURS} horas, cualquiera del equipo puede <B>rescatar</B> la defensa (con Vigía, desde el principio). Nadie tiene más de {MAX_PENDING_DEFENSES} defensas pendientes a la vez.
            </>,
            "Si ganas el reto, el país pierde defensa (lo que valga tu victoria). Cuando llega a 0, el país pasa a tu equipo.",
            "Al conquistar un país, empieza con la mitad de su defensa máxima.",
            `Si el que defiende gana, el país resiste. Con Muralla además sube su defensa (hasta ${WALL_OVER} por encima del máximo), con Escudo nadie lo puede retar durante unas horas y con Contraataque te dan ataques de más.`,
            "Quien defiende también gana monedas: si gana la defensa, como una victoria; si pierde, las de participar.",
          ]}
        />
        <p>
          <B>Las lecciones defienden.</B> Cada lección nueva que haces suma 1 de defensa (más con Estudio) al país más débil de tu equipo.
        </p>
        <p>
          <B>Si no aprendéis, perdéis defensa.</B> Si nadie de tu equipo hace una lección en {DECAY_AFTER_DAYS} días, vuestros países pierden defensa cada noche. El mapa avisa antes.
        </p>
        <p className="text-white/55">
          Revancha: si os han quitado un país en las últimas {REVENGE_HOURS} horas, los personajes con Revancha hacen que vuestras victorias allí cuenten más.
        </p>
      </Section>

      <Section id="mapa" title="Continentes">
        <List
          items={[
            "Un equipo controla un continente cuando tiene más de la mitad de sus países.",
            "Cada lunes, quien jugó la semana anterior en un equipo que controla al menos un continente recibe un sobre (uno, aunque sean varios continentes).",
            "La gran competición de equipos es la temporada: ver abajo.",
          ]}
        />
      </Section>

      <Section id="temporadas" title="Las temporadas">
        <p>
          El mapa se juega por <B>temporadas de 13 semanas</B> (unos 3 meses). La primera empieza el {new Date(SEASON_START + "T12:00:00Z").toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}. Hasta entonces es <B>pretemporada</B>: puedes jugar para practicar, pero ese día el mapa vuelve a empezar de cero y lo conquistado antes no da premios (tus personajes, tu pasaporte y tu colección se quedan). Gana el equipo que tenga <B>más países el último día</B> (si empatan, el que más ha conquistado en la temporada).
        </p>
        <p>Premio para cada persona que haya jugado al menos una partida en ese equipo durante la temporada:</p>
        <Table head={["Puesto", "Premio"]} rows={SEASON_PRIZES.map((p, i) => [`${i + 1}.º`, p.label])} />
        <p>
          Además, el equipo ganador entra en el <B>Salón de la fama</B>.
        </p>
        <p>Y tres premios individuales para los mejores de toda la escuela, con un <B>personaje exclusivo</B> que no sale en sobres ni en la tienda:</p>
        <Table
          head={["Premio", "Para", "Personaje"]}
          rows={SEASON_AWARDS.map((a, i) => [`${a.emoji} ${a.name}`, a.what, EXCLUSIVE_CHARACTERS[i]?.name ?? ""])}
        />
        <p className="text-white/55">Si ya tienes ese personaje, te llevas {SEASON_AWARD_REPEAT.label}.</p>
        <p>Cuando acaba una temporada:</p>
        <List
          items={[
            "Los países vuelven a estar libres y el mapa empieza de cero.",
            "Los equipos se igualan: si uno tiene muchos más jugadores activos, los últimos en llegar pasan al que tiene menos (te avisamos).",
            <>
              <B>Lo tuyo no se toca nunca:</B> pasaporte, personajes, colección, huecos del equipo, racha y monedas.
            </>,
          ]}
        />
        <p>
          Cómo va la temporada, en{" "}
          <Link href="/juego/temporada" className="font-semibold text-white underline underline-offset-4">
            Objetivos › Temporada
          </Link>
          .
        </p>
      </Section>

      <Section id="monedas" title="Cuántas monedas ganas">
        <p>
          Los premios del mapa <B>crecen con tu nivel</B> del pasaporte: cada nivel los multiplica por un poco más (al nivel 50, ×{prizeMult(49).toFixed(1).replace(".", ",")}).
        </p>
        <Table
          head={["Tu nivel", "Victoria", "Participar (perder)", "Golpe final (conquistar)"]}
          rows={levelsShown.map((L) => [L, scaled(PRIZE.win, L - 1), scaled(PRIZE.lose, L - 1), scaled(PRIZE.conquer, L - 1)])}
        />
        <p>Además, tu <B>primera victoria de cada día</B> te da +{DAILY_WIN_COINS} monedas extra.</p>
        <p className="pt-2">Todas las formas de ganar monedas:</p>
        <Table
          head={["Qué haces", "Monedas"]}
          rows={[
            ["Ganar una partida o una defensa", "Según tu nivel (tabla de arriba) + habilidades"],
            ["Perder (por participar)", "Según tu nivel"],
            ["Completar un país (golpe final)", "Según tu nivel"],
            ["Hacer una lección", `+${EARN.lesson}`],
            ["Tu primera lección del día", `+${DAILY_LESSON_COINS} extra`],
            ["Tu primera victoria del día", `+${DAILY_WIN_COINS} extra`],
            [`Aprobar el test de una lección (${Math.round(QUIZ_PASS * 10)} de 10; la completa)`, `+${XP_PASS} (pleno: +${XP_PASS + XP_PERFECT})`],
            ["Conseguir un cromo nuevo (acabar un curso)", `+${EARN.card}`],
            ["Recibir un Paúnto en la comunidad", `+${EARN.like}`],
            [`Cofre gratis (cada ${CHEST_HOURS} h)`, `${chestCoins.min}–${chestCoins.max} (o un ataque extra, un protector o un sobre)`],
            ["Cofre de las misiones del día", `${DAILY_CHEST.min}–${DAILY_CHEST.big}`],
            ["Misión de la semana", `+${WEEKLY_REWARD}`],
            ["Subir de nivel", "Premio del nivel (ver Pasaporte)"],
            ["Primeros pasos", "Premio de cada paso"],
            ["Cromos del álbum", "Cada día (ver más abajo)"],
            [`Volver tras ${WELCOME_DAYS} días o más sin entrar`, `+${WELCOME_COINS}`],
          ]}
        />
      </Section>

      <Section id="tienda" title="La tienda">
        <Table
          head={["Qué", "Precio"]}
          rows={[
            ["Un sobre", `${PACK_PRICE} monedas`],
            [`Lote de ${BIG_PACK.n} sobres`, `${n(BIG_PACK.price)} monedas`],
            ["Sobre dorado (trae un Oro seguro)", `${n(GOLD_PACK_PRICE)} monedas`],
            ...TIER_ORDER.map((t) => [
              `Personaje ${TIERS[t].name}`,
              `${n(CHAR_PRICE[t].normal)} / ${n(CHAR_PRICE[t].fuerte)} / ${n(CHAR_PRICE[t].estrella)} monedas (normal / fuerte / ⭐ estrella)`,
            ]),
            [`Ofertas del día (${DEALS} personajes, iguales para todos)`, `${Math.round(DEAL_OFF * 100)} % de descuento`],
            [`Ataque extra (hasta ${MAX_EXTRA_BUY} al día)`, `${EXTRA_ATTACK_PRICE} monedas`],
            [`Protector de racha (caben ${MAX_PROTECTORS})`, `${PROTECTOR_PRICE} monedas`],
            ["Rescatar la racha", `${RESCUE_PRICE} monedas`],
          ]}
        />
        <p className="text-white/55">El cofre gratis también está en la tienda.</p>
      </Section>

      <Section id="sobres" title="Los sobres">
        <p>Cada sobre trae un personaje del juego. Lo que puede salir:</p>
        <Table head={["Forma", "Probabilidad"]} rows={TIER_ORDER.map((t) => [TIERS[t].name, `${PACK_TIER_ODDS[t]} %`])} />
        <List
          items={[
            <>
              Si abres <B>{PITY} sobres seguidos</B> sin Oro, el siguiente trae un Oro seguro.
            </>,
            "El sobre dorado siempre trae un Oro.",
            "Si te sale uno que ya tienes, se guarda como repetido: en Juego › Puzles lo fusionas en uno mejor.",
            "Los personajes con Suerte hacen que salgan más Plata y Oro.",
            "Las ⭐ estrellas (los mejores de cada forma) salen 3 veces menos que los demás. Lo seguro es ahorrar y comprarlas en la tienda.",
            `Sobres gratis: la semana activa (lecciones ${ACTIVE_WEEK_DAYS} días de la semana), los Primeros pasos, los cursos que terminas (1 o 2 según el curso, como mucho ${COURSE_PACKS_WEEK} a la semana; los que pasen, ${COURSE_PACK_COINS} monedas cada uno), los huevos de la racha, los niveles del pasaporte, los continentes, los logros, a veces el cofre y las temporadas.`,
            "Los personajes llegan poco a poco, para que tengas tiempo de conocerlos y encariñarte con tu equipo.",
          ]}
        />
      </Section>

      <Section id="personajes" title="Los personajes">
        <p>Hay dos clases de personajes:</p>
        <List
          items={[
            <>
              <B>Los del álbum</B> son los de los cursos. Los consigues acabando el curso y te dan monedas cada día.
            </>,
            <>
              <B>Los del juego</B> ({GAME_CHARACTERS.length}) salen en sobres y en la tienda. Cada uno tiene una habilidad.
            </>,
          ]}
        />
        <p>
          <B>No valen lo mismo.</B> Cada personaje es Normal, Plata u Oro para siempre. Los Normales ayudan un poco, los Plata bastante y los Oro mucho. Por eso cuestan distinto en la tienda.
        </p>
        <p>
          <B>Tu equipo.</B> Solo cuentan las habilidades de los personajes que llevas en tu equipo (en Juego › Personajes). Empiezas con 1 hueco y puedes llegar a {MAX_ACTIVE_CARDS}: los cerrados salen con candado y se abren para siempre en partes distintas del juego:{" "}
          {SQUAD_SLOTS.slice(1)
            .map((x) => x.text.charAt(0).toLowerCase() + x.text.slice(1))
            .join(", ")}
          . Puedes llenarlos con quien quieras, también todos de Oro. Los cambias cuando quieras: toca un hueco libre para elegir, arrastra un personaje de tu colección hasta un hueco (con el dedo, mantenlo pulsado un momento y luego arrástralo), o «Equipo recomendado» para poner tus mejores sin repetir habilidad. Los personajes nuevos entran solos si tienes un hueco libre. Si llevas dos con la misma habilidad, solo cuenta la más fuerte (no se suman).
        </p>
        <p>
          <B>Fusiones.</B> Los personajes repetidos que te salen en los sobres se guardan, y en Juego › Puzles los fusionas en uno mejor, cuantas veces quieras: 5 repetidas cualesquiera dan un sobre plateado (Plata seguro, a veces Oro) y 3 repetidas de Plata u Oro dan un sobre dorado (Oro seguro). Así ningún personaje Normal sobra: todos te acercan a un Oro.
        </p>
        {TIER_ORDER.map((t) => {
          const list = GAME_CHARACTERS.filter((c) => c.tier === t);
          return (
            <div key={t} className="pt-3">
              <h3 className="text-[19px] font-semibold text-white" style={{ color: TIERS[t].color }}>
                {TIERS[t].name} · {list.length} personajes · de {n(CHAR_PRICE[t].normal)} a {n(CHAR_PRICE[t].estrella)} monedas en la tienda
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {list.map((c) => (
                  <div key={c.slug} className="flex gap-3 rounded-2xl bg-white/[.05] p-3 ring-1 ring-white/10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={charImage(c)} alt={c.name} loading="lazy" className="h-[88px] w-[66px] shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0">
                      <p className="font-semibold text-white">{c.name}</p>
                      <p className="text-[13px] font-medium" style={{ color: KIND_COLOR[ABILITIES[c.ability].kind] }}>
                        {ABILITIES[c.ability].name} · {KIND_NAME[ABILITIES[c.ability].kind]}
                      </p>
                      <p className="mt-1 text-[14.5px] leading-snug text-white/75">{sentence(abilityText(c.ability, c.value))}</p>
                      <p className="mt-1 text-[13px] text-white/50">
                        {bandOf(c) === "estrella" ? "⭐ " : ""}
                        {BAND_NAME[bandOf(c)]} · {n(priceOf(c))} monedas
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </Section>

      <Section id="habilidades" title="Las habilidades">
        <p>Hay {Object.keys(ABILITIES).length} habilidades, de 5 tipos. El número de cada una depende del personaje que la tiene.</p>
        {KINDS.map((k) => (
          <div key={k} className="pt-2">
            <h3 className="text-[18px] font-semibold" style={{ color: KIND_COLOR[k] }}>
              {KIND_NAME[k]}
            </h3>
            <p className="text-white/55">{KIND_HINT[k]}</p>
            <ul className="mt-1.5 space-y-1 pl-1">
              {Object.entries(ABILITIES)
                .filter(([, a]) => a.kind === k)
                .map(([id, a]) => {
                  const who = GAME_CHARACTERS.filter((c) => c.ability === id).map((c) => c.name);
                  return (
                    <li key={id}>
                      <B>{a.name}</B>
                      {who.length ? <span className="text-white/50"> ({who.join(", ")})</span> : <span className="text-white/40"> (ahora ningún personaje la tiene)</span>}
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </Section>

      <Section id="pasaporte" title="Tu pasaporte (niveles)">
        <p>
          Tu nivel va del 1 al {LEVEL_MAX}. Sube con <B>Paúntos</B> (experiencia):
        </p>
        <Table
          head={["Qué haces", "Paúntos"]}
          rows={[
            ["Hacer una lección (si está en dos cursos, cuenta una vez y queda hecha en los dos)", XP.lesson],
            ["Ganar una partida", XP.win],
            ["Jugar una partida", XP.played],
            ["Entrar un día", XP.day],
            [`Semana activa: lecciones en ${ACTIVE_WEEK_DAYS} días distintos de la semana`, XP.week],
            ["Recibir un Paúnto en la comunidad", XP.given],
            [`Compartir una publicación fuera (hasta ${SHARE_DAILY} al día)`, XP.share],
          ]}
        />
        <p>Cada nivel cuesta un poco más que el anterior, pero ninguno cuesta más de <B>{LEVEL_COST_CAP} Paúntos</B> (pasa a partir del nivel 47). Hasta el 25 se sube rápido; desde ahí cuesta más: con constancia, el nivel 50 llega en unos meses y el 100 es para los que no fallan casi nunca. Lo que hace falta para llegar a algunos niveles:</p>
        <Table head={["Nivel", "Paúntos en total"]} rows={[2, 5, 10, 25, 50, 75, 100].map((L) => [L, n(levelXp(L))])} />
        <p>Cada nivel trae un premio. Siempre algo distinto:</p>
        <List
          items={[
            `Cada 10 niveles: un marco de foto nuevo y sobres dorados (el primero, en el nivel ${firstFrame}).`,
            "Cada 5 niveles: sobres.",
            "Niveles acabados en 3: un protector de racha (si ya tienes todos, te dan monedas).",
            "Niveles acabados en 7: una bolsa grande de monedas.",
            "El resto: monedas, cada vez más.",
          ]}
        />
        <Table head={["Nivel", "Premio"]} rows={prizeLevels.map((L) => [L, levelPrize(L).label])} />
        <p>
          <B>Tu nivel nunca baja.</B> Lo que ganas es tuyo para siempre. Para que te compense volver cada semana está la <B>semana activa</B>: si haces lecciones en {ACTIVE_WEEK_DAYS} días distintos de la misma semana (de lunes a domingo), te llevas +{XP.week} Paúntos y un sobre. La ves en tu pasaporte.
        </p>
        <p>Y lo más importante: tu nivel multiplica las monedas que ganas en el mapa.</p>
      </Section>

      <Section id="pasos" title="Primeros pasos">
        <p>El juego se aprende con una lista de pasos en orden. Cada uno tiene su premio y abre una parte del juego. Lo que se abre no se vuelve a cerrar.</p>
        <Table
          head={["#", "Paso", "Premio", "Abre"]}
          rows={GOALS.map((g, i) => [i + 1, g.goal, rewardText(g.reward), g.opens ? PATH.find((p) => p.id === g.opens)!.name : "—"])}
        />
        <p className="text-white/55">
          Si ningún otro equipo tiene países que retar, el paso del reto se cambia por ganar 3 partidas, para que nunca te quedes atascado.
        </p>
      </Section>

      <Section id="racha" title="La racha">
        <List
          items={[
            "Cada día que haces una lección o juegas una partida, tu racha sube 1.",
            "Si un día no haces nada, se rompe y vuelve a empezar.",
            <>
              Un <B>protector</B> la salva automáticamente un día que fallas. Caben {MAX_PROTECTORS}. Se compran en la tienda ({PROTECTOR_PRICE} monedas), salen en algunos niveles y Salvavidas te da protectores cada semana.
            </>,
            <>
              Si te saltaste <B>un solo día</B> (ayer o anteayer), puedes <B>rescatarla</B> por {RESCUE_PRICE} monedas y vuelve a estar entera.
            </>,
            "Racha en pareja: invitas a alguien de tu equipo. Sube cada día que los dos hacéis algo. Si uno falla, se rompe para los dos.",
            <>
              <B>El huevo misterioso.</B> Cada día de racha tu huevo crece un poco más y van apareciendo grietas, pero nunca sabes cuántos días exactos le faltan. Tu <B>primer huevo</B> siempre es pequeño y se abre pronto (entre 3 y 6 días).
              A veces se abre pronto siendo pequeño ({EGG_REWARDS.pequeno.rewardText}), otras veces crece más ({EGG_REWARDS.grande.rewardText}) y cuando aguanta mucho y se hace gigante esconde un premio épico ({EGG_REWARDS.gigante.rewardText}).
              Si rompes la racha antes de que se abra, pierdes el progreso de incubación y empiezas con otro huevo. En cuanto abres el premio de un huevo, ya te sale el siguiente. Lo ves en Objetivos › Racha.
            </>,
          ]}
        />
      </Section>

      <Section id="album" title="El álbum de los cursos">
        <p>Cada curso que acabas te da su cromo para el álbum. El álbum es aparte del juego: los personajes de tus cromos trabajan para ti y te dan monedas cada día.</p>
        <p>
          <B>Todos trabajan.</B> Cada cromo que tienes es un personaje más trabajando. Cada uno da según las lecciones de su curso:
        </p>
        <Table
          head={["Lecciones del curso", "Monedas al día"]}
          rows={ALBUM_BANDS.map((b, i) => [
            b.upTo === Infinity ? `más de ${ALBUM_BANDS[i - 1].upTo}` : `${i ? ALBUM_BANDS[i - 1].upTo + 1 : 1}–${b.upTo}`,
            b.coins,
          ])}
        />
        <p className="text-white/55">
          El cromo se consigue al completar todas las lecciones del curso: las que tienen test, aprobándolo; las que no, con «Completar». Entre todos dan como mucho <B>{ALBUM_DAY_MAX} monedas al día</B> (salen cursos nuevos cada semana, y así las monedas siguen valiendo). Lo que ganan se guarda como mucho {ALBUM_MAX_DAYS} días y se recoge en el álbum (no en el juego). Los personajes del juego con Imán hacen que el álbum dé más, también por encima del tope.
        </p>
      </Section>

      <Section id="mas" title="Más cosas">
        <List
          items={[
            <>
              <B>Logros</B>: hay {ACHIEVEMENTS.length} medallas por cosas que haces en la escuela y en el juego, y {ACHIEVEMENTS.filter((a) => a.secret).length} son secretas (algunas se
              descubren solo con trucos escondidos por la web). Todas dan monedas y muchas además dan sobres, sobres dorados, protectores de racha, ataques extra para ese día, o
              insignias y marcos de foto que no se pueden comprar.
            </>,
            "Misiones del día: al terminarlas abres un cofre con monedas. Y cada semana hay una misión más grande.",
            `Defienden los jugadores activos (han jugado en los últimos ${ACTIVE_DAYS} días) que llevan más de ${NEW_DAYS} días en el juego.`,
            "Los administradores no tienen equipo y lo ven todo abierto.",
          ]}
        />
      </Section>

      <p className="text-center max-sm:hidden">
        <Link href="/juego" className="vm-white inline-block rounded-full px-8 py-3.5 text-[17px] font-semibold">
          Ir al mapa
        </Link>
      </p>
      <EggOnView code="normas" fx={["📜", "✅", "🎓"]} />
    </div>
  );
}
