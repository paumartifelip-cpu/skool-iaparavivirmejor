import Link from "next/link";
import { Plegable } from "@/components/game/Movil";
import ObjPage, { BlockTitle, Card, Figure, INK, INK2, LINE, MUTE } from "@/components/game/objetivos/ObjPage";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { dayKey } from "@/lib/game/game";
import { seasonLeaders, seasonStandings } from "@/lib/game/vm";
import { charImage, GAME_CHAR, SEASON_AWARDS, SEASON_PRIZES, SEASON_START, seasonOf, seasonRange, TEAMS, type TeamId } from "@/lib/game/vm-rules";
import { EmojiIcon } from "@/components/ui/EmojiText";

export const metadata = { title: "Temporada" };

const fmt = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("es-ES", { day: "numeric", month: "long", timeZone: "UTC" });
const PLACE = ["1.º", "2.º", "3.º", "4.º"];

/** La temporada del mapa: cuánto falta, cómo van los equipos y los premios individuales, qué se gana y el Salón de la fama. */
export default async function TemporadaPage() {
  const user = await requireUser();
  const today = dayKey();
  const n = seasonOf(today);
  const live = n > 0 ? n : 1;
  const { from, to } = seasonRange(live);
  const left = Math.max(0, Math.ceil((Date.parse(n > 0 ? to : SEASON_START) - Date.parse(today)) / 864e5));
  type Fame = { n: number; champion: TeamId | null; awards: { award: string; name: string; value: number }[] };
  // Todo a la vez: clasificación, premios, tu equipo y el Salón de la fama (antes, uno detrás de otro)
  const [standings, leaders, me, fameAll] = await Promise.all([
    seasonStandings(live),
    n > 0 ? seasonLeaders(n) : Promise.resolve([]),
    db.prepare("SELECT team FROM vm_members WHERE user_id = ?").get(user.id) as Promise<{ team: TeamId } | undefined>,
    Promise.all(
      Array.from({ length: Math.max(0, live - 1) }, (_, i) => live - 1 - i).map(async (k): Promise<Fame | null> => {
        const [m, awards] = await Promise.all([
          db.prepare("SELECT value FROM vm_meta WHERE key = ?").get(`temporada:${k}`) as Promise<{ value: string } | undefined>,
          db
            .prepare("SELECT a.award, u.name, a.value FROM vm_season_awards a JOIN users u ON u.id = a.user_id WHERE a.season = ? AND a.award <> 'campeon'")
            .all(k) as Promise<{ award: string; name: string; value: number }[]>,
        ]);
        return m ? { n: k, champion: (JSON.parse(m.value) as { champion: TeamId | null }).champion, awards } : null;
      }),
    ),
  ]);
  const fame = fameAll.filter((f): f is Fame => !!f);

  return (
    <ObjPage
      title={n > 0 ? `Temporada ${n}` : "La primera temporada"}
      text={
        n > 0
          ? `Del ${fmt(from)} al ${fmt(seasonRange(n + 1).from)}. Cada temporada dura 13 semanas: gana el equipo con más países al final.`
          : `Empieza el ${fmt(SEASON_START)}. Hasta entonces es pretemporada: puedes jugar para practicar, pero ese día el mapa vuelve a empezar de cero (tus personajes, tu pasaporte y tu colección se quedan). Cada temporada dura 13 semanas: gana el equipo con más países al final.`
      }
      emoji="🏆"
      bola="o-trofeo"
      accent="linear-gradient(155deg,#a855f7,#6d28d9)"
      aside={<Figure value={left} label={n > 0 ? (left === 1 ? "Día para el final" : "Días para el final") : left === 1 ? "Día para empezar" : "Días para empezar"} />}
    >
      {/* Móvil: cuándo empieza o acaba, en una frase, y el botón de jugar */}
      <div className="mb-5 sm:hidden">
        <p className="text-[17px] leading-snug" style={{ color: INK2 }}>
          {n > 0 ? "Gana el equipo con más países." : `Empieza el ${fmt(SEASON_START)}.`} {left === 1 ? "Queda 1 día." : `Quedan ${left} días.`}
        </p>
        <Link href="/juego" className="mt-3 flex min-h-12 items-center justify-center rounded-full bg-[#111827] max-sm:bg-[#0a84ff] px-5 text-[17px] font-semibold text-white">
          Jugar ahora
        </Link>
      </div>
      <BlockTitle>Cómo van los equipos</BlockTitle>
      <div className="grid gap-3 max-sm:gap-0 max-sm:divide-y max-sm:divide-black/[.08] sm:grid-cols-2 lg:grid-cols-4">
        {standings.map((s, i) => {
          const t = TEAMS[s.team];
          return (
            <Card key={s.team} className="p-5 max-sm:flex max-sm:min-h-[52px] max-sm:items-center max-sm:gap-3 max-sm:rounded-none max-sm:!bg-transparent max-sm:px-1 max-sm:py-2.5 max-sm:shadow-none max-sm:ring-0" tone={me?.team === s.team ? t.soft : undefined}>
              <p className="text-[13px] font-bold uppercase tracking-[.14em] max-sm:shrink-0 max-sm:!text-[17px] max-sm:normal-case max-sm:tracking-normal" style={{ color: MUTE }}>
                {PLACE[i]}<span className="max-sm:hidden"> puesto{me?.team === s.team ? " · tu equipo" : ""}</span>
              </p>
              <p className="mt-1 text-[22px] font-black max-sm:mt-0 max-sm:min-w-0 max-sm:flex-1 max-sm:!text-[17px] max-sm:font-normal max-sm:leading-tight" style={{ color: INK }}>
                <span style={{ color: t.color }}>●</span> {t.name}
                {me?.team === s.team && <span className="text-[14px] font-semibold sm:hidden"> · el tuyo</span>}
              </p>
              <p className="mt-1 text-[15px] max-sm:mt-0 max-sm:shrink-0" style={{ color: INK2 }}>
                {s.countries} {s.countries === 1 ? "país" : "países"}
              </p>
              <p className="mt-3 text-[13px] leading-snug max-sm:hidden" style={{ color: MUTE }}>
                Si acaba así: {SEASON_PRIZES[i].label}
              </p>
            </Card>
          );
        })}
      </div>
      <p className="mt-3 text-[14px] max-sm:hidden" style={{ color: MUTE }}>
        El premio es para cada persona que haya jugado al menos una partida en ese equipo durante la temporada.
      </p>
      <div className="mt-5 sm:hidden">
        <Plegable plain thin title="Qué gana cada equipo">
          <Card className="overflow-hidden">
            {SEASON_PRIZES.map((p, i) => (
              <p key={p.label} className="px-4 py-3 text-[15px] leading-snug" style={{ color: INK2, borderTop: i ? `1px solid ${LINE}` : undefined }}>
                <b style={{ color: INK }}>{PLACE[i]}</b> {p.label}
              </p>
            ))}
          </Card>
          <p className="mt-2 text-[14px]" style={{ color: MUTE }}>
            Para quien haya jugado al menos una partida.
          </p>
        </Plegable>
      </div>

      <div className="mt-10 max-sm:mt-2.5">
      <Plegable plain thin title="Personajes exclusivos" note="Tres premios para los mejores">
      <div className="max-sm:hidden">
        <BlockTitle>Premios individuales: personajes exclusivos</BlockTitle>
      </div>
      <div className="grid gap-4 max-sm:gap-2.5 sm:grid-cols-3">
        {SEASON_AWARDS.map((a) => {
          const c = GAME_CHAR[a.char];
          const l = leaders.find((x) => x.id === a.id);
          return (
            <Card key={a.id} className="overflow-hidden max-sm:flex">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c ? charImage(c) : ""} alt={c?.name ?? a.name} className="aspect-[3/4] w-full object-cover max-sm:w-[112px] max-sm:shrink-0 max-sm:self-start" />
              <div className="p-5 max-sm:min-w-0 max-sm:p-4">
                <p className="text-[19px] font-black" style={{ color: INK }}>
                  <EmojiIcon emoji={a.emoji} size={24} className="-my-1 mr-1.5 align-middle" />{a.name}
                </p>
                <p className="mt-1 text-[14px]" style={{ color: INK2 }}>
                  Para {a.what} en toda la escuela. Se lleva a <b>{c?.name}</b><span className="max-sm:hidden">, que no sale en sobres ni en la tienda</span>.
                </p>
                <p className="mt-3 border-t pt-3 text-[14px]" style={{ color: MUTE, borderColor: LINE }}>
                  {l ? (
                    <>
                      Ahora va primero: <b style={{ color: INK }}>{l.name.split(" ")[0]}</b> ({l.n})
                    </>
                  ) : (
                    "Todavía no hay nadie: puede ser tuyo."
                  )}
                </p>
              </div>
            </Card>
          );
        })}
      </div>
      <p className="mt-3 text-[14px]" style={{ color: MUTE }}>
        Si ya tienes ese personaje, te llevas 2 sobres dorados.
      </p>
      </Plegable>
      </div>

      <div className="mt-10 max-sm:mt-2.5">
      <Plegable plain thin title="Qué pasa al acabar">
      <div className="max-sm:hidden">
        <BlockTitle>Qué pasa al acabar</BlockTitle>
      </div>
      <Card className="max-sm:p-4 p-6 text-[15px] leading-relaxed">
        <ul className="list-disc space-y-1.5 pl-5" style={{ color: INK2 }}>
          <li>Se reparten los premios y el equipo ganador entra en el Salón de la fama.</li>
          <li>Los países vuelven a estar libres y el mapa empieza de cero.</li>
          <li>Los equipos se igualan: si uno tiene muchos más jugadores, alguno pasa al que tiene menos (te avisamos).</li>
          <li>
            <b>Lo tuyo no se toca nunca:</b> pasaporte, personajes, colección, huecos del equipo, racha y monedas.
          </li>
        </ul>
      </Card>
      </Plegable>
      </div>

      <div className="mt-10 max-sm:mt-2.5">
      <Plegable plain thin title="Salón de la fama">
      <div className="max-sm:hidden">
        <BlockTitle>Salón de la fama</BlockTitle>
      </div>
      {fame.length === 0 ? (
        <Card className="p-6 text-[15px]">
          <span style={{ color: MUTE }}>Aún no ha terminado ninguna temporada. ¿Será tu equipo el primero?</span>
        </Card>
      ) : (
        <div className="space-y-3">
          {fame.map((f) => (
            <Card key={f.n} className="p-5">
              <p className="text-[18px] font-black" style={{ color: INK }}>
                Temporada {f.n}: {f.champion ? `Equipo ${TEAMS[f.champion].name}` : "sin campeón"}
              </p>
              {f.awards.length > 0 && (
                <p className="mt-1 text-[14px]" style={{ color: INK2 }}>
                  {f.awards
                    .map((a) => {
                      const s = SEASON_AWARDS.find((x) => x.id === a.award);
                      return `${s?.name ?? a.award}: ${a.name.split(" ")[0]} (${a.value})`;
                    })
                    .join(" · ")}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
      </Plegable>
      </div>

      <p className="max-sm:mt-3 mt-10 text-center text-[14px]" style={{ color: MUTE }}>
        <Link href="/juego/como#temporadas" className="max-sm:inline-flex max-sm:min-h-12 max-sm:items-center max-sm:text-[18px] font-semibold underline underline-offset-4">
          Cómo funcionan las temporadas
        </Link>
      </p>
    </ObjPage>
  );
}
