import GameScreen from "@/components/game/GameScreen";
import WorldMap from "@/components/world/WorldMap";
import { requireUser } from "@/lib/auth";
import { balanceOf } from "@/lib/coins";
import { tx } from "@/lib/db";
import { gangIdOf } from "@/lib/gangs";
import { timeAgo } from "@/lib/social";
import { collectTribute, countryById, myEmpire, worldNews, worldView, WORLD } from "@/lib/world";
import { CONTINENTS, CONTINENT_MULT, REVENGE_HOURS, type ContinentId } from "@/lib/world-rules";

export const metadata = { title: "El mundo" };

const flag = (id: string) => String.fromCodePoint(...[...id].map((c) => 0x1f1a5 + c.charCodeAt(0)));

export default async function MundoPage() {
  const user = await requireUser();
  const gang = gangIdOf(user.id);
  // El tributo de vuestros países entra en el tesoro al abrir el mapa
  if (gang) tx(() => collectTribute(gang));
  const view = worldView(gang);
  const empire = gang ? myEmpire(gang) : null;
  const news = worldNews(10);
  const gangName = new Map(view.gangs.map((g) => [g.id, g]));
  const free = view.countries.filter((c) => !c.owner).length;

  return (
    <GameScreen
      eyebrow="El mundo"
      title="Conquistad el mundo aprendiendo"
      steps={[
        ["Llenad el tesoro", "Cada miembro aporta monedas. Vuestros países pagan tributo cada día."],
        ["Conquistad países", "Libres a precio base. Los de otras pandillas, según lo que aprendan."],
        ["Defendedlos aprendiendo", "Cada lección de la pandilla sube vuestra defensa. Si paráis, os los quitan."],
      ]}
    >
      <WorldMap
        countries={view.countries}
        gangs={view.gangs}
        myGang={gang}
        empire={empire ? { treasury: empire.treasury, count: empire.count, max: empire.max, defense: empire.defense, members: empire.members } : null}
        balance={balanceOf(user.id)}
      />

      <section className="grid gap-4 lg:grid-cols-3">
        {/* Clasificación de imperios */}
        <div className="rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10">
          <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">Imperios</p>
          {view.gangs.length === 0 ? (
            <p className="mt-3 text-white/65">Aún no hay pandillas. ¡La primera se puede quedar medio mundo!</p>
          ) : (
            <ol className="mt-3 space-y-2.5">
              {view.gangs.slice(0, 8).map((g, i) => (
                <li key={g.id} className={`flex items-center gap-3 ${g.id === gang ? "font-bold" : ""}`}>
                  <span className="w-5 text-center text-white/50">{i + 1}</span>
                  <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: g.color }} />
                  <span className="flex-1 truncate">
                    {g.emoji} {g.name}
                    {g.continents.map((c) => (
                      <span key={c} title={`Tiene ${CONTINENTS[c].name} entera`} className="ml-1">
                        {CONTINENTS[c].emoji}
                      </span>
                    ))}
                  </span>
                  <span className="text-[14px] tabular-nums text-white/70">{g.countries} países</span>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-4 text-[13px] text-white/45">Quedan {free} países libres de {WORLD.length}.</p>
        </div>

        {/* Continentes */}
        <div className="rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10">
          <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">Quién manda en cada continente</p>
          <ul className="mt-3 space-y-2.5">
            {view.rulers.map((r) => {
              const g = r.gang ? gangName.get(r.gang) : null;
              return (
                <li key={r.id} className="flex items-center gap-3">
                  <span className="text-[20px]">{CONTINENTS[r.id as ContinentId].emoji}</span>
                  <span className="flex-1">
                    <span className="block text-[15px] font-semibold">{CONTINENTS[r.id as ContinentId].name}</span>
                    <span className="text-[13px] text-white/55">{g ? `${g.emoji} ${g.name} · ${r.count} de ${r.total}` : `Nadie todavía · ${r.total} países`}</span>
                  </span>
                  <span className="h-2 w-16 overflow-hidden rounded-full bg-white/10">
                    <span className="block h-full rounded-full" style={{ width: `${(r.count / r.total) * 100}%`, background: g?.color ?? "transparent" }} />
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-[13px] text-white/45">Un continente entero multiplica su tributo ×{CONTINENT_MULT}.</p>
        </div>

        {/* Lo último */}
        <div className="rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10">
          <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">Últimas conquistas</p>
          {news.length === 0 ? (
            <p className="mt-3 text-white/65">Todavía no ha conquistado nadie. El mundo está esperando.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {news.map((n, i) => (
                <li key={i} className="text-[14px] leading-snug">
                  <span className="mr-1 text-[18px]">{flag(n.country)}</span>
                  <b>{n.emoji} {n.gang ?? "Una pandilla"}</b> conquistó <b>{countryById(n.country)?.name ?? n.country}</b>
                  {n.from_name && (
                    <>
                      {" "}
                      a {n.from_emoji} {n.from_name}
                    </>
                  )}
                  <span className="block text-[12px] text-white/45">
                    {n.user_name ? `${n.user_name} · ` : ""}
                    {timeAgo(n.at)} · {n.price} monedas
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {empire && empire.moves.length > 0 && (
        <section className="rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10">
          <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">Movimientos del tesoro</p>
          <ul className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">
            {empire.moves.map((m, i) => (
              <li key={i} className="flex items-center gap-3 text-[14px]">
                <span className="flex-1 truncate">
                  {m.note}
                  {m.user_name ? ` · ${m.user_name}` : ""}
                </span>
                <b className={m.amount > 0 ? "text-[#69db7c]" : "text-[#ff8787]"}>
                  {m.amount > 0 ? "+" : ""}
                  {m.amount}
                </b>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="border-t border-white/10 pt-6 text-[14px] leading-relaxed text-white/50">
        Si os quitan un país, recuperáis la mitad de su precio base y tenéis {REVENGE_HOURS} horas para reconquistarlo un 30 % más barato. Vuestra capital
        (el primer país) no se puede quitar mientras alguien de la pandilla aprenda algo cada semana.
      </p>
    </GameScreen>
  );
}
