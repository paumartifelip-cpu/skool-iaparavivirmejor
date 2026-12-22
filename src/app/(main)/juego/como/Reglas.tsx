import { EGG_REWARDS } from "@/lib/game/streak-egg";
import type { ReactNode } from "react";
import { WELCOME_COINS, WELCOME_DAYS } from "@/lib/game/game-rules";
import { GOALS, OPEN_DAY, PATH } from "@/lib/game/game-path";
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
  GAME_CHARACTERS,
  GOLD_PACK_PRICE,
  HOME_X,
  KIND_COLOR,
  KIND_NAME,
  LEVEL_FRAMES,
  LEVEL_MAX,
  LEADER_GAP,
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
  TEAMS,
  TIER_ORDER,
  TIERS,
  WIN_FREE,
  WIN_FREE_NEW,
  XP,
  abilityText,
  charImage,
  priceOf,
  scaled,
  sentence,
} from "@/lib/game/vm-rules";
import { CHEST_HOURS, CHEST_PRIZES, RESCUE_PRICE } from "@/lib/rewards/coins";
import { WEEKLY_REWARD } from "@/lib/rewards/quests";
import { DAILY_CHEST, EARN, QUIZ_PASS, XP_PASS, XP_PERFECT } from "@/lib/rewards/earn-rules";
import { ACHIEVEMENTS } from "@/lib/rewards/achievements";
import { SBCS } from "@/lib/rewards/sbc-rules";
import Pliegue from "./Pliegue";

/** El primer ataque (guiado) tiene menos preguntas: lo mismo que pickQuestions(…, 3) en vm.ts. */
export const GUIDED_QUESTIONS = 3;

const n = (x: number) => x.toLocaleString("es-ES");




function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-6 marker:text-[#4a5163]">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-[#14161f]/10">
      <table className="w-full text-left text-[15px]">
        <thead className="bg-[#f1f5fb] text-[#4a5163]">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-2.5 font-medium max-sm:px-2 max-sm:text-[17px] max-sm:leading-tight">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-[#14161f]/[.08]">
              {r.map((c, j) => (
                <td key={j} className="px-4 py-2.5 text-[#14161f] max-sm:px-2 max-sm:text-[17px] max-sm:leading-snug">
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

/** Cuadradito de color al lado del nombre (el nombre ya lo dice: el color solo acompaña). */
const Swatch = ({ color, small = false }: { color: string; small?: boolean }) => (
  <span aria-hidden className={`inline-block shrink-0 rounded-[4px] ring-1 ring-black/15 ${small ? "h-2.5 w-2.5" : "h-3.5 w-3.5"}`} style={{ background: color }} />
);

const B = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-[#14161f]">{children}</strong>;

/**
 * Todas las reglas, con todos los números (cada número sale de las constantes del juego), plegadas.
 * Si se añade una regla nueva al juego, se añade aquí.
 */
export default function Reglas() {
  const secs = QUESTION_MS / 1000;
  const teamNames = Object.values(TEAMS).map((t) => t.name);
  const chestCoins = CHEST_PRIZES.find((p) => p.kind === "monedas")!;
  const firstFrame = Math.min(...Object.values(LEVEL_FRAMES));
  const Section = Pliegue;
  const firstGoal = rewardText(GOALS[0].reward);
  const retoGoal = GOALS.find((g) => g.opens === "retos")!.goal;
  const pass = Math.round(QUIZ_PASS * 10);
  return (
    <>
      <Section id="resumen" title="Aprender">
        <List
          items={[
            "Las preguntas del juego salen de las lecciones que haces. Cuanto más aprendes, más fácil.",
            <>
              Debajo de cada lección hay un <B>test de 10 preguntas</B>. Acierta {pass} y la lección queda hecha. Si no llegas, repasa y vuelve a probar a los 3 minutos.
            </>,
            "Las lecciones sin test se marcan con el botón «Completar».",
            "Acaba un curso entero y te llevas su cromo para el álbum.",
            "Las monedas son del juego: nunca son dinero real.",
          ]}
        />
      </Section>

      <Section id="equipos" title="Los equipos">
        <List
          items={[
            <>
              Hay {teamNames.length} equipos: {teamNames.join(", ")}. Cada uno quiere pintar el mapa de su color.
            </>,
            "Te toca equipo la primera vez que entras: el que tiene menos gente, para que estén igualados.",
            "Los países que ganas son para tu equipo. Las monedas y los personajes, para ti.",
          ]}
        />
      </Section>

      <Section id="partida" title="Jugar una partida">
        <List
          items={[
            <>
              Toca un país y pulsa <B>Atacar</B>. Contesta <B>{QUESTIONS} preguntas</B>, con <B>{secs} segundos</B> cada una.
            </>,
            "Cada acierto da puntos. Cuanto antes contestas, más puntos.",
            <>
              Tienes <B>{ATTACKS_PER_DAY} ataques al día</B>. En la Tienda puedes comprar más ({EXTRA_ATTACK_PRICE} monedas, hasta {MAX_EXTRA_BUY} al día). El día del juego cambia a medianoche, hora de España.
            </>,
            <>
              <B>El primero es de práctica:</B> solo {GUIDED_QUESTIONS} preguntas, lo ganas seguro y no gasta ataques. Te llevas {firstGoal}.
            </>,
            "Si sales a mitad de partida, al volver sigues donde estabas.",
          ]}
        />
      </Section>

      <Section id="libres" title="Países grises (sin dueño)">
        <List
          items={[
            <>
              Ganas la partida si aciertas <B>{WIN_FREE} de {QUESTIONS}</B>. Tus primeros {NEW_DAYS} días, con {WIN_FREE_NEW} basta.
            </>,
            "Cada país necesita varias victorias. Las de todo tu equipo se suman.",
            "Cada equipo lleva su propia cuenta. El primero que llega se queda el país, y la cuenta de los demás vuelve a cero.",
            <>
              Los países grandes piden más victorias. España y Latinoamérica, el triple ({`×${HOME_X}`}). Al tocar un país ves cuántas os faltan.
            </>,
          ]}
        />
        <p className="text-[#4a5163]">
          Ejemplo: un país pide 6 victorias. Tu equipo lleva 5 y otro equipo lleva 3. Si alguien de tu equipo gana, llegáis a 6: el país es vuestro y el otro equipo vuelve a 0.
        </p>
      </Section>

      <Section id="retos" title="Países de otro equipo: retar y defender">
        <p>Se abre en los Primeros pasos, con «{retoGoal}», y como pronto el día {OPEN_DAY.retos} que juegas.</p>
        <List
          items={[
            <>
              Cada país tiene una <B>defensa</B>: las victorias que hacen falta para quitárselo.
            </>,
            <>
              Tú juegas. Alguien del otro equipo tiene <B>{DEFEND_HOURS} horas</B> para jugar las mismas preguntas. Gana quien saca <B>más puntos</B>. Si empatan, gana quien defiende. Si nadie defiende a tiempo, ganas tú.
            </>,
            <>
              A veces nadie del otro equipo puede defender (no juegan desde hace {ACTIVE_DAYS} días, están en su primera semana o ya tienen {MAX_PENDING_DEFENSES} defensas). Entonces se juega como un país gris: ganas si aciertas <B>{WIN_FREE}</B>.
            </>,
            "Si ganas, el país pierde defensa. Esa defensa es la misma para todos: cualquier equipo que gane le quita.",
            <>
              <B>Se lo lleva el equipo que deja la defensa en 0</B>, aunque otros hayan quitado más antes.
            </>,
            "Un país recién conquistado empieza con la mitad de su defensa.",
          ]}
        />
        <p className="text-[#4a5163]">
          Ejemplo: un país es del equipo Verde y tiene 4 de defensa. El Amarillo gana y le quita 2: quedan 2. El Azul gana y le quita 2: queda 0. El país pasa al Azul.
        </p>
        <p>
          <B>Para defender vuestros países:</B>
        </p>
        <List
          items={[
            "Cada lección que haces sube 1 la defensa del país más débil de tu equipo.",
            <>
              Si nadie de tu equipo hace lecciones en {DECAY_AFTER_DAYS} días, vuestros países pierden defensa cada noche. Nunca baja de 1: por esto no se pierde ningún país.
            </>,
            <>
              En las últimas {RESCUE_HOURS} horas, cualquiera del equipo puede defender un reto que nadie ha contestado.
            </>,
          ]}
        />
        <p>
          <B>Contra el que va primero:</B> si un equipo va el primero y os saca {LEADER_GAP} países o más, cada reto que le ganéis cuenta 1 más. Así nadie se escapa solo.
        </p>
        <p className="text-[#4a5163]">
          Como mucho puedes tener {MAX_OPEN_RETOS} retos esperando respuesta, y nadie tiene más de {MAX_PENDING_DEFENSES} defensas pendientes a la vez.
        </p>
      </Section>

      <Section id="temporadas" title="Temporadas y continentes">
        <List
          items={[
            <>
              El mapa se juega por <B>temporadas de 13 semanas</B>. Gana el equipo con <B>más países el último día</B> (si empatan, el que más ha conquistado).
            </>,
            "Todos los que jugaron en el equipo ganador se llevan premio. Los demás equipos, también, algo menos.",
            "Al acabar, el mapa vuelve a empezar. Tus personajes, monedas, nivel y racha no se tocan nunca.",
            <>
              <B>Continentes:</B> si tu equipo tiene más de la mitad de los países de un continente, cada lunes los que jugaron esa semana reciben un sobre.
            </>,
          ]}
        />
        <p className="text-[#4a5163]">
          La primera temporada empieza el {new Date(SEASON_START + "T12:00:00Z").toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}. Antes es de práctica: ese día el mapa vuelve a empezar.
        </p>
        <Table head={["Puesto", "Premio"]} rows={SEASON_PRIZES.map((p, i) => [`${i + 1}.º`, p.label])} />
        <p>Y tres premios para los mejores de la escuela, con un personaje que no se puede conseguir de otra forma:</p>
        <Table head={["Premio", "Para", "Personaje"]} rows={SEASON_AWARDS.map((a, i) => [a.name, a.what, EXCLUSIVE_CHARACTERS[i]?.name ?? ""])} />
        <p className="text-[#4a5163]">Si ya tienes ese personaje, te llevas {SEASON_AWARD_REPEAT.label}.</p>
      </Section>

      <Section id="monedas" title="Monedas">
        <p>Las ganas jugando y aprendiendo. Cuanto más nivel tienes, más monedas te da el mapa.</p>
        <Table
          head={["Qué haces", "Monedas"]}
          rows={[
            ["Ganar una partida o una defensa", `${scaled(PRIZE.win, 0)} o más (según tu nivel)`],
            ["Perder (por jugar o defender)", `${scaled(PRIZE.lose, 0)} o más`],
            ["Dar la última victoria que conquista un país", `${scaled(PRIZE.conquer, 0)} o más`],
            ["Tu primera victoria del día", `+${DAILY_WIN_COINS}`],
            ["Hacer una lección", `+${EARN.lesson} (la primera del día, +${DAILY_LESSON_COINS} más)`],
            [`Aprobar el test de una lección`, `+${XP_PASS} (todo bien: +${XP_PASS + XP_PERFECT})`],
            ["Acabar un curso (cromo nuevo)", `+${EARN.card}`],
            [`Cofre gratis (cada ${CHEST_HOURS} horas)`, `${chestCoins.min}–${chestCoins.max}, o un premio`],
            ["Misiones del día", `${DAILY_CHEST.min}–${DAILY_CHEST.big}`],
            ["Misión de la semana", `+${WEEKLY_REWARD}`],
            [`Volver tras ${WELCOME_DAYS} días sin entrar`, `+${WELCOME_COINS}`],
          ]}
        />
        <p className="text-[#4a5163]">También dan monedas subir de nivel, los Primeros pasos, los logros, los cromos del álbum y recibir un Paúnto (+{EARN.like}) en la comunidad.</p>
      </Section>

      <Section id="tienda" title="La tienda">
        <Table
          head={["Qué", "Precio"]}
          rows={[
            ["Un sobre", `${PACK_PRICE} monedas`],
            [`Lote de ${BIG_PACK.n} sobres`, `${n(BIG_PACK.price)} monedas`],
            ["Sobre dorado (trae un Oro seguro)", `${n(GOLD_PACK_PRICE)} monedas`],
            ...TIER_ORDER.map((t) => [`Personaje ${TIERS[t].name}`, `de ${n(CHAR_PRICE[t].normal)} a ${n(CHAR_PRICE[t].estrella)} monedas`]),
            [DEALS === 1 ? "Oferta del día" : `Ofertas del día (${DEALS})`, `${Math.round(DEAL_OFF * 100)} % más barato`],
            ["Ataque extra", `${EXTRA_ATTACK_PRICE} monedas`],
            [`Protector de racha (caben ${MAX_PROTECTORS})`, `${PROTECTOR_PRICE} monedas`],
          ]}
        />
        <p className="text-[#4a5163]">El cofre gratis y el rescate de la racha ({RESCUE_PRICE} monedas) están en Objetivos.</p>
      </Section>

      <Section id="sobres" title="Los sobres">
        <p>Cada sobre trae un personaje del juego. Puede salir:</p>
        <Table head={["Tipo", "Probabilidad"]} rows={TIER_ORDER.map((t) => [TIERS[t].name, `${PACK_TIER_ODDS[t]} %`])} />
        <List
          items={[
            <>
              Si abres <B>{PITY} sobres seguidos</B> sin Oro, el siguiente trae un Oro seguro.
            </>,
            "Si te sale uno repetido, se guarda. En Puzles juntas varios repetidos y te dan uno mejor.",
            `Hay sobres gratis: por aprender ${ACTIVE_WEEK_DAYS} días en una semana, por acabar cursos (como mucho ${COURSE_PACKS_WEEK} a la semana; los demás, ${COURSE_PACK_COINS} monedas), por la racha, por subir de nivel, por los continentes, por los logros y por la temporada.`,
          ]}
        />
      </Section>

      <Section id="personajes" title="Los personajes">
        <List
          items={[
            <>
              Hay {GAME_CHARACTERS.length} personajes del juego. Salen en sobres y en la tienda. Cada uno tiene una <B>habilidad</B> que te ayuda.
            </>,
            "Pueden ser Normal, Plata u Oro. Los Normales ayudan un poco, los Plata bastante y los Oro mucho.",
            <>
              <B>Solo ayudan los que llevas en tu equipo</B> (en Juego › Personajes). Empiezas con 1 hueco y llegas a {MAX_ACTIVE_CARDS}. Se abren así:{" "}
              {SQUAD_SLOTS.slice(1)
                .map((x) => x.text.charAt(0).toLowerCase() + x.text.slice(1))
                .join(", ")}
              .
            </>,
            "Para ponerlos, toca un hueco libre o pulsa «Equipo recomendado». Si llevas dos con la misma habilidad, solo cuenta la más fuerte.",
            "Fusiones (en Puzles): 5 repetidos te dan un sobre plateado y 3 repetidos de Plata u Oro, un sobre dorado. Tu personaje original nunca se pierde.",
          ]}
        />
        <p className="text-[#4a5163]">Los personajes del álbum son otros: los de los cursos. Te dan monedas cada día (ver «El álbum»).</p>
        <Table
          head={["Puzle", "Qué pide", "Premio", "Cada cuánto"]}
          rows={SBCS.map((x) => [x.name, x.text, x.reward.label, x.repeat === "week" ? "Cada semana" : x.repeat === "once" ? "Una vez" : "Siempre"])}
        />
        <p className="pt-2">Todos los personajes y lo que hacen:</p>
        {TIER_ORDER.map((t) => {
          const list = GAME_CHARACTERS.filter((c) => c.tier === t);
          return (
            <div key={t} className="pt-3">
              <h3 className="flex items-center gap-2 text-[19px] font-semibold text-[#14161f]">
                <Swatch color={TIERS[t].bg[1]} />
                {TIERS[t].name} · {list.length} personajes · de {n(CHAR_PRICE[t].normal)} a {n(CHAR_PRICE[t].estrella)} monedas en la tienda
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {list.map((c) => (
                  <div key={c.slug} className="flex gap-3 rounded-2xl bg-white p-3 ring-1 ring-[#14161f]/10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={charImage(c)} alt={c.name} loading="lazy" className="h-[88px] w-[66px] shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#14161f]">{c.name}</p>
                      <p className="flex items-center gap-1.5 text-[14px] font-medium text-[#4a5163]">
                        <Swatch color={KIND_COLOR[ABILITIES[c.ability].kind]} small />
                        {ABILITIES[c.ability].name} · {KIND_NAME[ABILITIES[c.ability].kind]}
                      </p>
                      <p className="mt-1 text-[14.5px] leading-snug text-[#4a5163]">{sentence(abilityText(c.ability, c.value))}</p>
                      <p className="mt-1 text-[13px] text-[#4a5163]">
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

      <Section id="pasaporte" title="Tu nivel (pasaporte)">
        <List
          items={[
            <>
              Tu nivel va del 1 al {LEVEL_MAX} y sube con <B>Paúntos</B>: los ganas haciendo lecciones (+{XP.lesson}), jugando (+{XP.played}), ganando (+{XP.win}) y entrando cada día (+{XP.day}).
            </>,
            <>
              Si haces lecciones {ACTIVE_WEEK_DAYS} días de la misma semana, te llevas +{XP.week} Paúntos y un sobre.
            </>,
            `Cada nivel trae un premio: monedas, sobres, protectores de racha y, cada 10 niveles (el primero en el ${firstFrame}), un marco de foto nuevo.`,
            "Tu nivel nunca baja. Y cuanto más alto, más monedas te da el mapa.",
          ]}
        />
      </Section>

      <Section id="pasos" title="Primeros pasos">
        <p>Una lista de pasos para aprender a jugar. Cada uno tiene premio y abre una parte del juego que ya no se cierra.</p>
        <p>
          <B>El juego se abre poco a poco:</B> como mucho, una cosa nueva por cada día que juegas. Aunque ya hayas hecho el paso, lo que abre llega en su día (te lo dice: «Mañana se abre…»).
        </p>
        <Table
          head={["#", "Paso", "Premio", "Abre"]}
          rows={GOALS.map((g, i) => {
            const p = g.opens ? PATH.find((x) => x.id === g.opens)! : null;
            const from = p ? OPEN_DAY[p.id] : undefined;
            return [i + 1, g.goal, rewardText(g.reward), p ? `${p.name}${from && from > 1 ? ` (desde el día ${from})` : ""}` : "—"];
          })}
        />
        <p className="text-[#4a5163]">
          Sin paso, solo con los días: {PATH.filter((p) => OPEN_DAY[p.id] && !GOALS.some((g) => g.opens === p.id)).map((p) => `${p.name.charAt(0).toLowerCase()}${p.name.slice(1)} (día ${OPEN_DAY[p.id]})`).join(" y ")}.
        </p>
        <p className="text-[#4a5163]">Si no hay ningún país de otro equipo que retar, el paso del reto se cambia por ganar 3 partidas.</p>
      </Section>

      <Section id="racha" title="La racha">
        <List
          items={[
            "Cada día que entras en la escuela, tu racha sube 1. Si un día no entras, vuelve a empezar.",
            <>
              Un <B>protector</B> la salva un día que fallas: se gasta solo cuando vuelves a entrar. Caben {MAX_PROTECTORS}. Si te saltaste solo un día, puedes <B>rescatarla</B> por {RESCUE_PRICE} monedas.
            </>,
            "Racha en pareja: con alguien de tu equipo. Sube los días que los dos hacéis una lección o jugáis una partida.",
            <>
              <B>El huevo:</B> crece con cada día de racha y un día se abre con un premio. Cuanto más aguanta, mejor premio (hasta {EGG_REWARDS.gigante.rewardText}). Si rompes la racha, empiezas otro.
            </>,
          ]}
        />
      </Section>

      <Section id="album" title="El álbum">
        <p>Cada curso que acabas te da su cromo. Los personajes de tus cromos trabajan para ti y te dan monedas cada día: más cuanto más largo es el curso.</p>
        <Table
          head={["Lecciones del curso", "Monedas al día"]}
          rows={ALBUM_BANDS.map((b, i) => [b.upTo === Infinity ? `más de ${ALBUM_BANDS[i - 1].upTo}` : `${i ? ALBUM_BANDS[i - 1].upTo + 1 : 1}–${b.upTo}`, b.coins])}
        />
        <p className="text-[#4a5163]">
          Entre todos dan como mucho {ALBUM_DAY_MAX} monedas al día. Se guardan {ALBUM_MAX_DAYS} días: recógelas en el álbum.
        </p>
      </Section>

      <Section id="mas" title="Más cosas">
        <List
          items={[
            <>
              <B>Logros:</B> {ACHIEVEMENTS.length} medallas por cosas que haces ({ACHIEVEMENTS.filter((a) => a.secret).length} son secretas). Todas dan premio.
            </>,
            "Misiones: cada día unas pequeñas que abren un cofre, y cada semana una más grande.",
            `Defienden los que han jugado en los últimos ${ACTIVE_DAYS} días y llevan más de ${NEW_DAYS} días en el juego.`,
          ]}
        />
      </Section>
    </>
  );
}
