import Link from "next/link";
import ObjPage, { BlockTitle, Card, Figure, INK, INK2, LINE, MUTE } from "@/components/game/objetivos/ObjPage";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { seasonLeaders, seasonStandings } from "@/lib/game/vm";
import { charImage, GAME_CHAR, SEASON_AWARDS, SEASON_PRIZES, SEASON_START, seasonOf, seasonRange, TEAMS, type TeamId } from "@/lib/game/vm-rules";

export const metadata = { title: "Temporada" };

const fmt = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("es-ES", { day: "numeric", month: "long", timeZone: "UTC" });
const PLACE = ["1.º", "2.º", "3.º", "4.º"];

/** La temporada del mapa: cuánto falta, cómo van los equipos y los premios individuales, qué se gana y el Salón de la fama. */
export default async function TemporadaPage() {
  const user = await requireUser();
  const today = new Date().toISOString().slice(0, 10);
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
      accent="linear-gradient(155deg,#a855f7,#6d28d9)"
      aside={<Figure value={left} label={n > 0 ? (left === 1 ? "Día para el final" : "Días para el final") : left === 1 ? "Día para empezar" : "Días para empezar"} />}
    >
      <BlockTitle>Cómo van los equipos</BlockTitle>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {standings.map((s, i) => {
          const t = TEAMS[s.team];
          return (
            <Card key={s.team} className="p-5" tone={me?.team === s.team ? t.soft : undefined}>
              <p className="text-[13px] font-bold uppercase tracking-[.14em]" style={{ color: MUTE }}>
                {PLACE[i]} puesto{me?.team === s.team ? " · tu equipo" : ""}
              </p>
              <p className="mt-1 text-[22px] font-black" style={{ color: INK }}>
                {t.emoji} {t.name}
              </p>
              <p className="mt-1 text-[15px]" style={{ color: INK2 }}>
                {s.countries} {s.countries === 1 ? "país" : "países"}
              </p>
              <p className="mt-3 text-[13px] leading-snug" style={{ color: MUTE }}>
                Si acaba así: {SEASON_PRIZES[i].label}
              </p>
            </Card>
          );
        })}
      </div>
      <p className="mt-3 text-[14px]" style={{ color: MUTE }}>
        El premio es para cada persona que haya jugado al menos una partida en ese equipo durante la temporada.
      </p>

      <div className="mt-10">
        <BlockTitle>Premios individuales: personajes exclusivos</BlockTitle>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {SEASON_AWARDS.map((a) => {
          const c = GAME_CHAR[a.char];
          const l = leaders.find((x) => x.id === a.id);
          return (
            <Card key={a.id} className="overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c ? charImage(c) : ""} alt={c?.name ?? a.name} className="aspect-[3/4] w-full object-cover" />
              <div className="p-5">
                <p className="text-[19px] font-black" style={{ color: INK }}>
                  {a.emoji} {a.name}
                </p>
                <p className="mt-1 text-[14px]" style={{ color: INK2 }}>
                  Para {a.what} en toda la escuela. Se lleva a <b>{c?.name}</b>, que no sale en sobres ni en la tienda.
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

      <div className="mt-10">
        <BlockTitle>Qué pasa al acabar</BlockTitle>
      </div>
      <Card className="p-6 text-[15px] leading-relaxed">
        <ul className="list-disc space-y-1.5 pl-5" style={{ color: INK2 }}>
          <li>Se reparten los premios y el equipo ganador entra en el Salón de la fama.</li>
          <li>Los países vuelven a estar libres y el mapa empieza de cero.</li>
          <li>Los equipos se igualan: si uno tiene muchos más jugadores, alguno pasa al que tiene menos (te avisamos).</li>
          <li>
            <b>Lo tuyo no se toca nunca:</b> pasaporte, personajes, colección, huecos del equipo, racha y monedas.
          </li>
        </ul>
      </Card>

      <div className="mt-10">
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
                Temporada {f.n}: {f.champion ? `${TEAMS[f.champion].emoji} Equipo ${TEAMS[f.champion].name}` : "sin campeón"}
              </p>
              {f.awards.length > 0 && (
                <p className="mt-1 text-[14px]" style={{ color: INK2 }}>
                  {f.awards
                    .map((a) => {
                      const s = SEASON_AWARDS.find((x) => x.id === a.award);
                      return `${s?.emoji ?? ""} ${s?.name ?? a.award}: ${a.name.split(" ")[0]} (${a.value})`;
                    })
                    .join(" · ")}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      <p className="mt-10 text-center text-[14px]" style={{ color: MUTE }}>
        <Link href="/juego/como#temporadas" className="font-semibold underline underline-offset-4">
          Cómo funcionan las temporadas
        </Link>
      </p>
    </ObjPage>
  );
}
