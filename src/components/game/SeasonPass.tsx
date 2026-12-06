"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import Avatar from "@/components/Avatar";
import GameIcon, { type IconName } from "@/components/game/GameIcon";
import RewardModal from "@/components/game/RewardModal";
import { claimTier, setFrame } from "@/lib/client-actions";
import type { PackDrop } from "@/lib/coin-actions";
import { fireworks, haptic, sounds } from "@/lib/fx";
import { FRAMES, SEASON_PRIZES, TIER_POINTS, TIERS, type FrameId, type TierReward } from "@/lib/game-rules";

type Tier = { k: number; reward: TierReward; reached: boolean; claimed: boolean };
type Row = { id: string; name: string; avatar: string | null; frame: string | null; points: number };

const ICON: Record<TierReward["kind"], IconName> = { coins: "coins", pack: "pack", frame: "frame", card: "star" };
const SHORT = (r: TierReward) => (r.kind === "coins" ? `${r.amount}` : r.kind === "pack" ? (r.pack === "grande" ? "Sobre grande" : "Sobre") : r.kind === "frame" ? "Marco" : "Personaje");
const fmt = (n: number) => n.toLocaleString("es-ES");

/** Anillo de progreso (como los de Actividad del Apple Watch). */
function Ring({ value, size = 168, children }: { value: number; size?: number; children: React.ReactNode }) {
  const r = size / 2 - 12;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="season-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ff2d55" />
            <stop offset="100%" stopColor="#ff9f0a" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f0f0f3" strokeWidth={16} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#season-ring)"
          strokeWidth={16}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, Math.max(0.02, value)))}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export default function SeasonPass({
  serverNow,
  season,
  board,
  myId,
  frame,
  frames,
}: {
  serverNow: number;
  season: {
    n: number;
    name: string;
    end: string;
    points: number;
    tier: number;
    toNext: number;
    tiers: Tier[];
    card: { name: string; image: string | null; focus: number };
  };
  board: Row[];
  myId: string;
  frame: string | null;
  frames: FrameId[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [prize, setPrize] = useState<{ text: string; drops: PackDrop[] } | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const days = Math.max(0, Math.ceil((Date.parse(season.end) - serverNow) / 864e5));
  const inTier = season.tier >= TIERS ? TIER_POINTS : season.points - season.tier * TIER_POINTS;
  const ready = season.tiers.filter((t) => t.reached && !t.claimed);
  const next = season.tiers.find((t) => !t.reached);
  const last = season.tiers[TIERS - 1];

  // Al abrir, el camino se coloca en tu escalón.
  useEffect(() => {
    const el = track.current?.querySelector<HTMLElement>(`[data-k="${Math.max(1, season.tier)}"]`);
    if (el && track.current) track.current.scrollLeft = el.offsetLeft - track.current.clientWidth / 2 + el.clientWidth / 2;
  }, [season.tier]);

  /** Recoge uno o todos los regalos pendientes y los enseña juntos. */
  function claim(ks: number[]) {
    start(async () => {
      const texts: string[] = [];
      const drops: PackDrop[] = [];
      try {
        for (const k of ks) {
          const r = await claimTier(k);
          texts.push(r.text);
          drops.push(...r.drops);
        }
      } catch (e) {
        if (!texts.length) return alert((e as Error).message);
      }
      sounds.fanfare();
      haptic([20, 40, 30]);
      fireworks(ks.includes(TIERS) ? 10 : 3);
      setPrize({ text: texts.join("\n"), drops });
      router.refresh();
    });
  }
  function wear(f: FrameId | null) {
    start(async () => {
      try {
        await setFrame(f);
        router.refresh();
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  return (
    <section id="temporada" className="scroll-mt-44 rounded-[28px] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_40px_rgba(0,0,0,.05)] sm:p-10">
      {/* Cabecera: qué es y cómo vas */}
      <div className="flex flex-col-reverse items-start gap-8 md:flex-row md:items-center md:justify-between">
        <div className="max-w-[520px]">
          <p className="text-[14px] font-medium text-mute">
            Temporada {season.n} · Quedan {days} días
          </p>
          <h2 className="mt-1 text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[48px]">{season.name}</h2>
          <p className="mt-3 text-[17px] leading-relaxed text-ink-2">
            Cada moneda que ganas te sube en el camino. Cada {TIER_POINTS} monedas, un escalón, y cada escalón trae un regalo. Es gratis.
          </p>
          {ready.length > 0 ? (
            <button
              onClick={() => claim(ready.map((t) => t.k))}
              disabled={pending}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-[16px] font-medium text-white transition hover:bg-black disabled:opacity-50"
            >
              <GameIcon name="gift" size={18} />
              {pending ? "Abriendo…" : ready.length === 1 ? "Recoger tu regalo" : `Recoger ${ready.length} regalos`}
            </button>
          ) : (
            <p className="mt-6 text-[15px] text-mute">
              {season.tier >= TIERS ? "Has completado el camino entero." : `Te faltan ${season.toNext} monedas para el siguiente regalo.`}
            </p>
          )}
        </div>
        <Ring value={(season.tier + inTier / TIER_POINTS) / TIERS}>
          <div>
            <p className="text-[52px] font-semibold leading-none tracking-[-0.04em]">{season.tier}</p>
            <p className="mt-1 text-[13px] font-medium text-mute">de {TIERS} escalones</p>
          </div>
        </Ring>
      </div>

      {/* El camino de 30 escalones */}
      <div ref={track} className="relative -mx-2 mt-10 overflow-x-auto px-6 pb-3 [mask-image:linear-gradient(90deg,transparent,#000_5%,#000_95%,transparent)] [scrollbar-width:none]">
        <div className="relative flex w-max gap-1">
          <div className="absolute left-[34px] right-[34px] top-[38px] h-[3px] rounded-full bg-[#f0f0f3]" />
          <div
            className="absolute left-[34px] top-[38px] h-[3px] rounded-full bg-[linear-gradient(90deg,#ff2d55,#ff9f0a)]"
            style={{ width: `calc((100% - 68px) * ${Math.max(0, season.tier - 1) / (TIERS - 1)})` }}
          />
          {season.tiers.map((t) => {
            const isNow = t.reached && !t.claimed;
            const isCard = t.reward.kind === "card";
            return (
              <button
                key={t.k}
                data-k={t.k}
                onClick={() => isNow && claim([t.k])}
                disabled={!isNow || pending}
                title={`Escalón ${t.k} · ${t.reward.label}${t.reached ? "" : ` · a las ${fmt(t.k * TIER_POINTS)} monedas`}`}
                className="group relative flex w-[68px] shrink-0 flex-col items-center gap-2 text-center disabled:cursor-default"
              >
                <span className={`text-[11px] font-medium ${t.reached ? "text-ink-2" : "text-mute/70"}`}>{t.k}</span>
                <span
                  className={`relative grid h-11 w-11 place-items-center rounded-full transition ${
                    isNow
                      ? "bg-ink text-white shadow-[0_6px_18px_rgba(0,0,0,.25)] group-hover:scale-105"
                      : t.claimed
                        ? "bg-[#f0f0f3] text-ink-2"
                        : isCard
                          ? "bg-white text-[#ff9f0a] ring-[1.5px] ring-[#ffd8a8]"
                          : "bg-white text-[#c7c7cc] ring-[1.5px] ring-[#ececf0]"
                  }`}
                >
                  {isCard && season.card.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={season.card.image}
                      alt=""
                      className={`h-full w-full rounded-full object-cover ${t.reached ? "" : "opacity-60 grayscale"}`}
                      style={{ objectPosition: `50% ${season.card.focus}%` }}
                    />
                  ) : (
                    <GameIcon name={t.claimed ? "check" : ICON[t.reward.kind]} size={t.claimed ? 18 : 20} stroke={t.claimed ? 2.2 : 1.7} />
                  )}
                </span>
                <span className={`text-[12px] leading-tight ${isNow ? "font-semibold text-ink" : t.reached ? "text-ink-2" : "text-mute"}`}>
                  {SHORT(t.reward)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-mute">
        <span className="inline-flex items-center gap-1.5">
          <GameIcon name="coins" size={14} /> Monedas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <GameIcon name="pack" size={14} /> Sobre de personajes
        </span>
        <span className="inline-flex items-center gap-1.5">
          <GameIcon name="frame" size={14} /> Marco para tu foto
        </span>
        <span className="inline-flex items-center gap-1.5">
          <GameIcon name="star" size={14} /> Personaje de la temporada
        </span>
      </p>

      {/* Siguiente regalo · Gran premio · Clasificación */}
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <div className="rounded-[22px] bg-page p-5">
          <p className="text-[13px] font-medium text-mute">Siguiente regalo</p>
          {next ? (
            <div className="mt-3 flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-ink">
                <GameIcon name={ICON[next.reward.kind]} size={24} />
              </span>
              <div>
                <p className="text-[17px] font-semibold">{next.reward.label}</p>
                <p className="text-[14px] text-mute">
                  Escalón {next.k} · te faltan {next.k * TIER_POINTS - season.points} monedas
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-[17px] font-semibold">¡Ya lo tienes todo!</p>
          )}
        </div>

        <div className="flex items-center gap-4 rounded-[22px] bg-[linear-gradient(135deg,#fff4e6,#ffe8ec)] p-5">
          {season.card.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={season.card.image}
              alt=""
              className="h-[84px] w-[60px] shrink-0 rounded-xl object-cover shadow-[0_8px_20px_rgba(255,45,85,.25)]"
              style={{ objectPosition: `50% ${season.card.focus}%` }}
            />
          )}
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-[#c2410c]">Gran premio · escalón {TIERS}</p>
            <p className="mt-0.5 text-[17px] font-semibold leading-tight">{season.card.name}</p>
            <p className="mt-1 text-[13px] text-ink-2">
              {last.claimed ? "¡Ya es tuyo!" : "Solo se consigue esta temporada. Después, no vuelve."}
            </p>
          </div>
        </div>

        <div className="rounded-[22px] bg-page p-5">
          <p className="flex items-center justify-between text-[13px] font-medium text-mute">
            <span>Clasificación</span>
            <span>
              Premios {SEASON_PRIZES[0]} · {SEASON_PRIZES[1]} · {SEASON_PRIZES[2]}
            </span>
          </p>
          <ol className="mt-3 space-y-2">
            {board.length === 0 && <li className="text-[14px] text-mute">Aún no hay nadie. ¡Sé el primero!</li>}
            {board.slice(0, 5).map((r, i) => (
              <li key={r.id} className="flex items-center gap-3">
                <span className={`w-4 text-[14px] font-semibold ${i < 3 ? "text-ink" : "text-mute"}`}>{i + 1}</span>
                <Avatar user={r} size={28} />
                <span className={`flex-1 truncate text-[15px] ${r.id === myId ? "font-semibold" : ""}`}>{r.id === myId ? "Tú" : r.name}</span>
                <span className="text-[14px] tabular-nums text-ink-2">{fmt(r.points)}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Lo que pasa al acabar, en una línea, y los marcos */}
      <div className="mt-6 flex flex-col gap-4 border-t border-line pt-6 text-[14px] text-mute md:flex-row md:items-center md:justify-between">
        <p className="flex items-start gap-2">
          <GameIcon name="clock" size={18} className="mt-px shrink-0" />
          <span>
            Al acabar la temporada, <b className="font-medium text-ink-2">tus personajes y tu nivel se quedan</b>. La ciudad y la clasificación empiezan
            de cero, para que cualquiera pueda ganar la siguiente.
          </span>
        </p>
        {frames.length > 0 && (
          <div className="flex shrink-0 items-center gap-2">
            <span>Tu marco:</span>
            {frames.map((f) => (
              <button
                key={f}
                onClick={() => wear(frame === f ? null : f)}
                disabled={pending}
                title={frame === f ? `Quitar ${FRAMES[f].name.toLowerCase()}` : `Ponerte el ${FRAMES[f].name.toLowerCase()}`}
                className={`h-7 w-7 rounded-full p-[3px] transition ${frame === f ? "ring-2 ring-ink ring-offset-2" : "opacity-70 hover:opacity-100"}`}
                style={{ background: FRAMES[f].ring }}
              >
                <span className="block h-full w-full rounded-full bg-white" />
              </button>
            ))}
          </div>
        )}
      </div>

      {prize && <RewardModal title="Tus regalos" text={prize.text} drops={prize.drops} onClose={() => setPrize(null)} />}
    </section>
  );
}
