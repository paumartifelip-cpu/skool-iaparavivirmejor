import PathLocked from "@/components/game/PathLocked";
import { learnedOf, pathGate } from "@/lib/game-path";
import GameScreen from "@/components/game/GameScreen";
import WorldMap from "@/components/world/WorldMap";
import { requireUser } from "@/lib/auth";
import { balanceOf } from "@/lib/coins";
import { tx } from "@/lib/db";
import { gangIdOf } from "@/lib/gangs";
import { timeAgo } from "@/lib/social";
import {
  collectTribute,
  countryById,
  myEmpire,
  worldNews,
  worldView,
  WORLD,
} from "@/lib/world";
import {
  CONTINENT_MULT,
  CONTINENTS,
  flag,
  MAX_DEFENSE,
  REVENGE_HOURS,
  REVENGE_OFF,
  TRIBUTE_CAP_HOURS,
} from "@/lib/world-rules";

export const metadata = { title: "El mundo" };

export default async function MundoPage() {
  const user = await requireUser();
  const gate = pathGate(user, "mundo");
  if (gate) return <PathLocked step={gate} lessons={learnedOf(user.id).lessons} />;
  const gang = gangIdOf(user.id);
  // Lo que han dado vuestros países entra en la hucha al abrir el mapa
  if (gang) tx(() => collectTribute(gang));
  const view = worldView(gang);
  const empire = gang ? myEmpire(gang) : null;
  const news = worldNews(8);
  const free = view.countries.filter((c) => !c.owner).length;

  return (
    <GameScreen
      eyebrow="Conquista en pandilla"
      title="El mundo"
      compact
      aside={
        <span className="inline-flex rounded-full bg-white/10 px-4 py-2 text-[14px] font-medium text-white/80 ring-1 ring-white/15">
          {free} de {WORLD.length} países libres
        </span>
      }
    >
      <div className="space-y-6">
        <WorldMap
          countries={view.countries}
          gangs={view.gangs}
          myGang={gang}
          empire={
            empire
              ? {
                  treasury: empire.treasury,
                  count: empire.count,
                  max: empire.max,
                  defense: empire.defense,
                  members: empire.members,
                }
              : null
          }
          balance={balanceOf(user.id)}
        />

        <section className="grid gap-4 lg:grid-cols-2">
          {/* Quién va ganando */}
          <div className="rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10">
            <h2 className="text-[20px] font-bold">🏆 Quién va ganando</h2>
            {view.gangs.length === 0 ? (
              <p className="mt-3 text-white/65">
                Aún no hay pandillas. ¡La primera se puede quedar medio mundo!
              </p>
            ) : (
              <ol className="mt-4 space-y-3">
                {view.gangs.slice(0, 6).map((g, i) => (
                  <li
                    key={g.id}
                    className={`flex items-center gap-3 text-[16px] ${g.id === gang ? "font-bold" : ""}`}
                  >
                    <span className="w-6 text-center">
                      {["🥇", "🥈", "🥉"][i] ?? i + 1}
                    </span>
                    <span
                      className="h-4 w-4 shrink-0 rounded-full"
                      style={{ background: g.color }}
                    />
                    <span className="flex-1 truncate">
                      {g.emoji} {g.name}
                      {g.id === gang && (
                        <span className="ml-2 text-[13px] font-semibold text-[#5eb0ff]">
                          la tuya
                        </span>
                      )}
                      {g.continents.map((c) => (
                        <span
                          key={c}
                          title={`Tiene ${CONTINENTS[c].name} entera`}
                          className="ml-1"
                        >
                          {CONTINENTS[c].emoji}
                        </span>
                      ))}
                    </span>
                    <span className="tabular-nums text-white/70">
                      {g.countries} {g.countries === 1 ? "país" : "países"}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Lo último que ha pasado */}
          <div className="rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10">
            <h2 className="text-[20px] font-bold">📰 Lo último</h2>
            {news.length === 0 ? (
              <p className="mt-3 text-white/65">
                Todavía no ha conquistado nadie. El mundo está esperando.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {news.map((n, i) => (
                  <li key={i} className="flex gap-3 text-[15px] leading-snug">
                    <span className="text-[24px] leading-none">
                      {flag(n.country)}
                    </span>
                    <span>
                      <b>
                        {n.emoji} {n.gang ?? "Una pandilla"}
                      </b>{" "}
                      {n.from_name ? "le quitó" : "conquistó"}{" "}
                      <b>{countryById(n.country)?.name ?? n.country}</b>
                      {n.from_name && (
                        <>
                          {" "}
                          a {n.from_emoji} {n.from_name}
                        </>
                      )}
                      <span className="block text-[12px] text-white/45">
                        {n.user_name ? `${n.user_name} · ` : ""}
                        {timeAgo(n.at)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {empire && empire.moves.length > 0 && (
          <details className="rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10">
            <summary className="cursor-pointer text-[17px] font-semibold">
              💰 Movimientos de la hucha
            </summary>
            <ul className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2">
              {empire.moves.map((m, i) => (
                <li key={i} className="flex items-center gap-3 text-[14px]">
                  <span className="flex-1 truncate">
                    {m.note}
                    {m.user_name ? ` · ${m.user_name}` : ""}
                  </span>
                  <b
                    className={
                      m.amount > 0 ? "text-[#69db7c]" : "text-[#ff8787]"
                    }
                  >
                    {m.amount > 0 ? "+" : ""}
                    {m.amount}
                  </b>
                </li>
              ))}
            </ul>
          </details>
        )}

        <details className="rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10">
          <summary className="cursor-pointer text-[17px] font-semibold">
            📜 Todas las reglas
          </summary>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-white/75">
            <li>
              Los países grandes cuestan más, pero también dan más monedas cada
              día.
            </li>
            <li>
              Un país libre cuesta siempre lo mismo. Uno de otra pandilla cuesta
              más cuanto más ha aprendido esa pandilla en los últimos 7 días
              (hasta +{MAX_DEFENSE * 100} %).
            </li>
            <li>
              El primer país que conquistáis es vuestra capital 👑. Nadie os la
              puede quitar mientras alguien de la pandilla aprenda algo cada
              semana.
            </li>
            <li>
              Si os quitan un país, recuperáis la mitad de lo que vale y tenéis{" "}
              {REVENGE_HOURS} horas para reconquistarlo un {REVENGE_OFF * 100} %
              más barato.
            </li>
            <li>
              Si tenéis un continente entero, sus países dan el doble (×
              {CONTINENT_MULT}).
            </li>
            <li>Podéis tener 3 países más por cada persona de la pandilla.</li>
            <li>
              Lo que dan los países se guarda hasta {TRIBUTE_CAP_HOURS / 24}{" "}
              días: entrad de vez en cuando para cobrarlo.
            </li>
          </ul>
        </details>
      </div>
    </GameScreen>
  );
}
