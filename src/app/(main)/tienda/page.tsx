import Coin from "@/components/coins/Coin";
import AlbumLogo from "@/components/AlbumLogo";
import Link from "next/link";
import GameBackdrop from "@/components/game/GameBackdrop";
import GameScreen from "@/components/game/GameScreen";
import FreeChest from "@/components/coins/FreeChest";
import RescueButton from "@/components/coins/RescueButton";
import MintBox from "@/components/coins/MintBox";
import PackShop from "@/components/coins/PackShop";
import { MINT_CAP_HOURS, mintState, packPrice, PACKS } from "@/lib/card-power";
import { weekEvent } from "@/lib/game-events";
import { unlockState } from "@/lib/unlocks";
import { requireUser } from "@/lib/auth";
import {
  balanceOf,
  CHEST_HOURS,
  CHEST_ODDS,
  chestHours,
  chestReadyAt,
  EARN,
  earnedOf,
  historyOf,
  LEAGUE_PRIZES,
  LEAGUES,
  RESCUE_PRICE,
  rescueOffer,
  serverTime,
  settleLastWeek,
  weekStanding,
  weekWindow,
} from "@/lib/coins";

export const metadata = { title: "Tienda" };

const SOON = [
  {
    emoji: "🖼️",
    name: "Marcos para tu foto",
    text: "Que se note en la comunidad que eres de los que más aprenden.",
  },
  {
    emoji: "🎨",
    name: "Color de tu nombre",
    text: "Tu nombre en dorado, arcoíris o neón en los comentarios.",
  },
];

function endsIn(iso: string) {
  const ms = Date.parse(iso) - Date.now();
  const d = Math.floor(ms / 864e5);
  const h = Math.floor((ms % 864e5) / 36e5);
  return d > 0 ? `${d} d ${h} h` : `${h} h`;
}

export default async function TiendaPage() {
  const user = await requireUser();
  settleLastWeek();
  const balance = balanceOf(user.id);
  const earned = earnedOf(user.id);
  const me = weekStanding(user.id);
  const week = weekWindow();
  const nextLeague = LEAGUES.find((l) => l.min > me.coins);
  const rescue = rescueOffer(user.id);
  const history = historyOf(user.id);
  const mint = mintState(user.id);
  const now = serverTime();
  const packs = unlockState(user).find((f) => f.id === "sobres")!;
  const sale = weekEvent().code === "rebajas";

  return (
    <GameBackdrop>
      <GameScreen
        eyebrow="Cofre, sobres y más"
        title="Tienda"
        steps={[
          ["Gana monedas", "Aprendiendo: lecciones, tests y cursos."],
          [
            "Abre el cofre gratis",
            `Se carga solo cada ${chestHours(user.id)} horas.`,
          ],
          ["Compra sobres", "Traen copias para subir tus cromos de nivel."],
        ]}
        aside={
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-2xl bg-white/10 px-5 py-2.5 ring-1 ring-white/15">
              <Coin size={26} />
              <span>
                <b className="block text-[26px] leading-none tabular-nums">
                  {balance}
                </b>
                <span className="text-[12px] text-white/60">
                  en tu monedero · {earned} ganadas
                </span>
              </span>
            </span>
            <Link
              href="/leaderboards"
              className="rounded-2xl px-5 py-2.5 ring-1 transition hover:bg-white/10"
              style={{
                boxShadow: `inset 0 0 0 1px ${me.league.color}`,
                background: `${me.league.color}22`,
              }}
              title={`Se reinicia en ${endsIn(week.endsAt)} · premios: 🥇${LEAGUE_PRIZES[0]} 🥈${LEAGUE_PRIZES[1]} 🥉${LEAGUE_PRIZES[2]}`}
            >
              <b className="block text-[17px] leading-tight">
                {me.league.emoji} Liga {me.league.name} · {me.rank}º
              </b>
              <span className="text-[12px] text-white/60">
                {me.coins} esta semana
                {nextLeague
                  ? ` · ${nextLeague.min - me.coins} más para ${nextLeague.name}`
                  : " · ¡liga máxima!"}
              </span>
            </Link>
          </div>
        }
      >
        <div className="space-y-6">
          <FreeChest
            serverNow={now}
            readyAt={chestReadyAt(user.id)}
            odds={CHEST_ODDS}
            hours={chestHours(user.id)}
          />

          <MintBox
            serverNow={now}
            perDay={mint.perDay}
            since={mint.since}
            capHours={MINT_CAP_HOURS}
            cards={mint.cards}
          />

          {/* Sobres */}
          <section className="rounded-2xl border border-line bg-white p-6">
            <h2 className="flex items-center gap-2 text-[20px] font-bold">
              <AlbumLogo size={28} /> Sobres de cromos
            </h2>
            <p className="mb-4 mt-1 text-[15px] text-ink-2">
              Cada sobre trae copias de los cromos que ya tienes. Con copias y
              monedas subes tus cromos de nivel en el{" "}
              <Link href="/album" className="text-[#0071e3] hover:underline">
                álbum
              </Link>{" "}
              y producen más monedas cada día.
            </p>
            {sale && packs.open && (
              <p className="mb-4 rounded-xl bg-[#fff1f0] px-4 py-2.5 text-[14px] font-semibold text-[#c92a2a]">
                🎁 Semana de rebajas: todos los sobres cuestan un 30 % menos
                hasta el domingo.
              </p>
            )}
            {packs.open ? (
              <PackShop
                packs={PACKS.map((p) => ({
                  ...p,
                  odds: { ...p.odds },
                  price: packPrice(p),
                  was: packPrice(p) < p.price ? p.price : undefined,
                }))}
                balance={balance}
                owned={mint.cards}
              />
            ) : (
              <div className="rounded-xl border-2 border-dashed border-line p-6 text-center">
                <p className="text-[28px]">🔒</p>
                <p className="font-bold">
                  Los sobres y subir cromos de nivel se desbloquean{" "}
                  {packs.when.toLowerCase()}.
                </p>
                <p className="text-[14px] text-mute">
                  {packs.left}. Mientras tanto, termina cursos para conseguir
                  cromos.
                </p>
              </div>
            )}
          </section>

          {/* Tienda */}
          <section className="rounded-2xl border border-line bg-white p-6">
            <h2 className="mb-4 text-[20px] font-bold">🛒 Más cosas</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-3 rounded-xl border border-[#ffd8bf] bg-[#fff6ef] p-4">
                <div className="flex items-start gap-3">
                  <span className="text-[34px]">🛟</span>
                  <div>
                    <h3 className="font-bold">Rescate de racha</h3>
                    <p className="text-[14px] text-ink-2">
                      ¿Un día sin entrar? Recupéralo y tu racha 🔥 sigue entera,
                      como si nada.
                    </p>
                  </div>
                </div>
                {rescue ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-[#e8590c]">
                      Recuperas una racha de {rescue.streak} días
                    </span>
                    <RescueButton
                      price={RESCUE_PRICE}
                      canAfford={balance >= RESCUE_PRICE}
                      streak={rescue.streak}
                    />
                  </div>
                ) : (
                  <p className="text-[13px] text-mute">
                    Ahora no lo necesitas: aparece cuando te saltas un día.
                    Cuesta {RESCUE_PRICE} <Coin />.
                  </p>
                )}
              </div>
              {SOON.map((s) => (
                <div
                  key={s.name}
                  className="flex items-start gap-3 rounded-xl border border-dashed border-line p-4 opacity-75"
                >
                  <span className="text-[34px] grayscale-[.3]">{s.emoji}</span>
                  <div>
                    <h3 className="font-bold">
                      {s.name}{" "}
                      <span className="ml-1 rounded-full bg-[#ececf0] px-2 py-0.5 text-[11px] font-bold uppercase text-mute">
                        Muy pronto
                      </span>
                    </h3>
                    <p className="text-[14px] text-ink-2">{s.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <section className="rounded-2xl border border-line bg-white p-6">
              <h2 className="mb-3 text-[18px] font-bold">
                Cómo se ganan monedas
              </h2>
              <ul className="space-y-2 text-[15px]">
                {EARN.map((e) => (
                  <li key={e.text} className="flex items-center gap-3">
                    <span className="w-6 text-center">{e.emoji}</span>
                    <span className="flex-1">{e.text}</span>
                    <b className="text-[#8a5a00]">
                      +{e.coins} <Coin />
                    </b>
                  </li>
                ))}
                <li className="flex items-center gap-3">
                  <span className="w-6 text-center">🎁</span>
                  <span className="flex-1">
                    Cofre gratis cada {CHEST_HOURS} horas (menos con el Puerto
                    de tu ciudad)
                  </span>
                  <b className="text-[#8a5a00]">
                    3–60 <Coin />
                  </b>
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-6 text-center">🏆</span>
                  <span className="flex-1">
                    Quedar entre los 3 primeros de la liga semanal
                  </span>
                  <b className="text-[#8a5a00]">
                    hasta +{LEAGUE_PRIZES[0]} <Coin />
                  </b>
                </li>
              </ul>
            </section>

            <section className="rounded-2xl border border-line bg-white p-6">
              <h2 className="mb-3 text-[18px] font-bold">
                Últimos movimientos
              </h2>
              {history.length === 0 ? (
                <p className="text-[14px] text-mute">
                  Aún no tienes movimientos. Completa una lección o abre el
                  cofre gratis.
                </p>
              ) : (
                <ul className="space-y-1.5 text-[14px]">
                  {history.map((h, i) => (
                    <li key={i} className="flex items-center gap-3">
                      <span className="flex-1 truncate">{h.label}</span>
                      <span className="text-[12px] text-mute">
                        {h.at.slice(0, 10).split("-").reverse().join("/")}
                      </span>
                      <b
                        className={
                          h.coins > 0 ? "text-[#2f9e44]" : "text-[#e03131]"
                        }
                      >
                        {h.coins > 0 ? "+" : ""}
                        {h.coins} <Coin />
                      </b>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </GameScreen>
    </GameBackdrop>
  );
}
