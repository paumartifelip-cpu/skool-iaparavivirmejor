import PathLocked from "@/components/game/PathLocked";
import { learnedOf, pathGate } from "@/lib/game-path";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import CardStage from "@/components/club/CardStage";
import GameScreen from "@/components/game/GameScreen";
import { requireUser } from "@/lib/auth";
import { TIERS } from "@/lib/card-designs";
import { ownedItems } from "@/lib/market";
import { playerCard } from "@/lib/player-card";
import { lastWeekStar, settleStar, STAR_PRIZE, starRace } from "@/lib/weekly";

export const metadata = { title: "Tu carta" };

const WHERE: Record<string, [string, string]> = {
  con: ["/classroom", "Entra y aprende algo cada día"],
  cur: ["/classroom", "Completa lecciones"],
  tes: ["/classroom", "Aprueba los tests de las lecciones"],
  com: ["/community", "Publica y comenta en la comunidad"],
  ayu: ["/community", "Ayuda a otros: cada «me gusta» cuenta"],
  col: ["/album", "Consigue cromos y súbelos de nivel"],
};

export default async function CartaPage() {
  const user = await requireUser();
  const gate = pathGate(user, "carta");
  if (gate) return <PathLocked step={gate} lessons={learnedOf(user.id).lessons} />;
  settleStar();
  const card = playerCard(user.id)!;
  const designs = [...ownedItems(user.id)].filter((i) => i.startsWith("design:")).map((i) => i.slice(7));
  const star = lastWeekStar();
  const race = starRace(3);
  const next = (Object.values(TIERS).find((t) => t.min > card.media) ?? null) as (typeof TIERS)[keyof typeof TIERS] | null;

  return (
    <GameScreen
      eyebrow="Tu carta"
      title="Tu carta de alumno"
      steps={[
        ["Aprende y participa", "Cada cosa que haces sube una de tus 6 estadísticas."],
        ["Sube tu media", "Bronce, plata, oro… y élite a partir de 85."],
        ["Lúcela", "Tu media se ve junto a tu nombre en la comunidad."],
      ]}
    >
      <section className="grid items-center gap-10 rounded-[32px] bg-white/[.04] p-6 ring-1 ring-white/10 md:grid-cols-[auto_1fr] md:p-10">
        <CardStage
          card={{ name: card.name, avatar: card.avatar, media: card.media, tier: card.tier, role: card.role, stats: card.stats, design: card.design, level: card.level, badge: card.badge }}
          seen={card.seen}
          designs={designs}
          star={card.star}
        />
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">Media {card.media} · {TIERS[card.tier].name}</p>
          <h2 className="mt-1 text-[30px] font-bold tracking-[-0.02em]">
            {next ? `Te faltan ${next.min - card.media} para ${next.name}` : "Estás en lo más alto"}
          </h2>
          <ul className="mt-6 space-y-3.5">
            {card.stats.map((s) => (
              <li key={s.key}>
                <Link href={WHERE[s.key][0]} className="group block">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[16px] font-semibold">
                      <span className="mr-2 inline-block w-9 text-white/45">{s.code}</span>
                      {s.name}
                    </span>
                    <b className="text-[20px] tabular-nums">{s.value}</b>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-[linear-gradient(90deg,#0a84ff,#5eb0ff)]" style={{ width: `${((s.value - 40) / 59) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-[13px] text-white/50 group-hover:text-white/80">
                    {WHERE[s.key][1]} › <span className="text-white/35">({s.how.toLowerCase()})</span>
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/tienda" className="mt-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-[15px] font-semibold hover:bg-white/20">
            Camisetas y más diseños de carta en la tienda ›
          </Link>
        </div>
      </section>

      {/* Alumno de la semana */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[26px] bg-[linear-gradient(160deg,#1c1c1c,#000)] p-6 ring-1 ring-[#ffd76a]/30">
          <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-[#ffd76a]">⭐ Alumno de la semana</p>
          {star ? (
            <div className="mt-3 flex items-center gap-4">
              <Avatar user={{ id: star.user_id, name: star.name, avatar: star.avatar }} size={64} />
              <div>
                <p className="text-[24px] font-bold">{star.name}</p>
                <p className="text-[14px] text-white/60">Ganó {star.coins} monedas aprendiendo la semana pasada.</p>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-[16px] text-white/70">El lunes saldrá el primero. ¿Serás tú?</p>
          )}
          <p className="mt-4 text-[14px] text-white/55">
            Cada lunes, quien más aprendió la semana anterior se lleva {STAR_PRIZE} monedas y luce la carta negra y dorada toda la semana.
          </p>
        </div>
        <div className="rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10">
          <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">La carrera de esta semana</p>
          {race.length === 0 ? (
            <p className="mt-3 text-[16px] text-white/70">Aún nadie ha ganado monedas esta semana. Empieza tú.</p>
          ) : (
            <ol className="mt-3 space-y-2.5">
              {race.map((r, i) => (
                <li key={r.id} className="flex items-center gap-3">
                  <span className="w-6 text-center text-[18px]">{["🥇", "🥈", "🥉"][i]}</span>
                  <Avatar user={r} size={36} />
                  <span className={`flex-1 truncate text-[16px] ${r.id === user.id ? "font-bold text-[#5eb0ff]" : ""}`}>{r.name}</span>
                  <b className="tabular-nums">{r.coins}</b>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </GameScreen>
  );
}
