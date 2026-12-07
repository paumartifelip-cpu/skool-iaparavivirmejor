import PathLocked from "@/components/game/PathLocked";
import { pathGate } from "@/lib/game/game-path";
import Link from "next/link";
import { rankView } from "@/lib/game/game-rank";
import CardStage from "@/components/rewards/club/CardStage";
import GameScreen from "@/components/game/GameScreen";
import { requireUser } from "@/lib/auth/auth";
import { ownedItems } from "@/lib/rewards/market";
import { playerCard } from "@/lib/rewards/player-card";

export const metadata = { title: "Tu ficha" };

const WHERE: Record<string, [string, string]> = {
  con: ["/classroom", "Entra y aprende algo cada día"],
  cur: ["/classroom", "Completa lecciones"],
  tes: ["/classroom", "Aprueba los tests de las lecciones"],
  com: ["/community", "Publica y comenta en la comunidad"],
  ayu: ["/community", "Ayuda a otros: cada «me gusta» cuenta"],
  col: ["/album", "Consigue personajes y súbelos de nivel"],
};

export default async function CartaPage() {
  const user = await requireUser();
  const gate = await pathGate(user, "carta");
  if (gate) return <PathLocked step={gate} />;
  const card = (await playerCard(user.id))!;
  const designs = [...await ownedItems(user.id)].filter((i) => i.startsWith("design:")).map((i) => i.slice(7));
  const rank = await rankView(user.id);

  return (
    <GameScreen
      eyebrow="Tu ficha"
      title="Tu ficha de alumno"
      steps={[
        ["Aprende y participa", "Cada cosa que haces sube una de tus 6 estadísticas."],
        ["Sube de rango", "El número de tu ficha es tu rango: sube aprendiendo y jugando."],
        ["Lúcela", "Tu ficha se ve junto a tu nombre en la comunidad."],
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
          <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">
            {rank.emoji} Rango {rank.label}
          </p>
          <h2 className="mt-1 text-[30px] font-bold tracking-[-0.02em]">Te faltan {rank.left} puntos para el siguiente rango</h2>
          <p className="mt-2 text-[15px] text-white/55">Tus 6 estadísticas dicen cómo eres como alumno. No cuentan para nada más.</p>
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
          <Link href="/juego/tienda" className="mt-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-[15px] font-semibold hover:bg-white/20">
            Camisetas y más diseños de carta en la tienda ›
          </Link>
        </div>
      </section>

    </GameScreen>
  );
}
