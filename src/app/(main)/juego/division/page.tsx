import PathLocked from "@/components/game/PathLocked";
import { pathGate } from "@/lib/game/game-path";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import Coin from "@/components/rewards/coins/Coin";
import GameScreen from "@/components/game/GameScreen";
import { Countdown } from "@/components/game/GameHub";
import { requireUser } from "@/lib/auth/auth";
import { serverTime } from "@/lib/rewards/coins";
import { DIVISION_COLORS, divisionCounts, divisionTable, KEEP_MIN, promoPrize, PROMOTE_MIN, PROMOTE_PCT, settleDivisions, START_DIVISION, TOP_DIVISION } from "@/lib/rewards/divisions";

export const metadata = { title: "Divisiones" };

const ZONE = {
  up: { label: "Sube", color: "#34c759", bg: "rgba(52,199,89,.14)" },
  safe: { label: "Se queda", color: "rgba(255,255,255,.55)", bg: "transparent" },
  down: { label: "Baja", color: "#ff453a", bg: "rgba(255,69,58,.14)" },
};

export default async function DivisionPage() {
  const user = await requireUser();
  const gate = await pathGate(user, "divisiones");
  if (gate) return <PathLocked step={gate} />;
  await settleDivisions();
  const t = await divisionTable(user.id);
  const counts = await divisionCounts();
  const meIdx = t.rows.findIndex((r) => r.user_id === user.id);
  const me = t.rows[meIdx];
  const admin = user.role === "admin";

  const status = admin
    ? "Como administrador no compites en las divisiones: aquí ves cómo van tus alumnos."
    : !me
      ? "Gana monedas aprendiendo esta semana para entrar en la tabla."
      : me.zone === "up"
        ? `¡Estás en zona de ascenso! Si sigues así, el lunes subes a la División ${t.division - 1}.`
        : me.zone === "down"
          ? `Cuidado: con menos de ${KEEP_MIN} monedas esta semana bajarás. Te faltan ${KEEP_MIN - me.coins}.`
          : t.division === TOP_DIVISION
            ? "Estás en la División 1. Ahora toca mantenerse."
            : `Te quedas en tu división. Para subir: estar entre el ${Math.round(PROMOTE_PCT * 100)} % mejor y ganar al menos ${PROMOTE_MIN} monedas.`;

  return (
    <GameScreen
      eyebrow="Divisiones"
      title="Sube de división cada semana"
      steps={[
        ["Aprende durante la semana", "Cada moneda que ganas aprendiendo cuenta para tu división."],
        ["El lunes, ascensos", `El ${Math.round(PROMOTE_PCT * 100)} % mejor sube y gana un premio.`],
        ["Mantente", `Quien gana menos de ${KEEP_MIN} monedas en la semana, baja.`],
      ]}
    >
      <section className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="relative overflow-hidden rounded-[32px] p-8 ring-1 ring-white/10 sm:p-10" style={{ background: "radial-gradient(circle at 85% 20%, rgba(255,255,255,.15), transparent 50%), #0b1030" }}>
          <div className="flex flex-wrap items-center gap-8">
            <div
              className="grid h-[150px] w-[130px] shrink-0 place-items-center text-[#070a17] shadow-[0_20px_60px_rgba(0,0,0,.5)]"
              style={{ background: DIVISION_COLORS[t.division], clipPath: "polygon(50% 0, 100% 14%, 100% 72%, 50% 100%, 0 72%, 0 14%)" }}
            >
              <span className="text-center leading-none">
                <span className="block text-[13px] font-bold uppercase tracking-[.2em]">División</span>
                <span className="block text-[68px] font-black">{t.division}</span>
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#5eb0ff]">
                {admin ? "Vista de administrador" : me ? `Vas ${meIdx + 1}º de ${t.rows.length} · tu mejor: ${t.best}` : `División ${t.division} · tu mejor: ${t.best}`}
              </p>
              <h2 className="mt-2 text-[30px] font-bold leading-tight tracking-[-0.02em]">{status}</h2>
              <p className="mt-3 text-[15px] text-white/60">
                La semana se cierra en <Countdown serverNow={serverTime()} target={t.endsAt} />
                {!admin && t.division > TOP_DIVISION && <> · subir a la {t.division - 1} da {promoPrize(t.division - 1)} <Coin size={14} /></>}
              </p>
              {t.lastMove && (
                <p className="mt-2 text-[14px] text-white/50">
                  La semana pasada {t.lastMove.to_div < t.lastMove.from_div ? `subiste de la ${t.lastMove.from_div} a la ${t.lastMove.to_div} ⬆️` : `bajaste de la ${t.lastMove.from_div} a la ${t.lastMove.to_div} ⬇️`}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* La escalera */}
        <ol className="rounded-[28px] bg-white/[.06] p-4 ring-1 ring-white/10">
          {Array.from({ length: START_DIVISION }, (_, i) => i + 1).map((d) => (
            <li key={d} className={`flex items-center gap-3 rounded-xl px-3 py-1.5 ${d === t.division ? "bg-white/15" : ""}`}>
              <span className="h-5 w-5 shrink-0 rounded-md" style={{ background: DIVISION_COLORS[d] }} />
              <span className={`flex-1 text-[14px] ${d === t.division ? "font-bold" : "text-white/75"}`}>División {d}</span>
              <span className="text-[12px] text-white/45">{counts.get(d) ?? 0}</span>
              {!admin && d === t.division && <span className="text-[12px] font-bold text-[#5eb0ff]">TÚ</span>}
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-[28px] bg-white/[.06] p-6 ring-1 ring-white/10">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[22px] font-bold tracking-[-0.01em]">Tabla de la División {t.division}</h2>
          <Link href="/leaderboards" className="rounded-full bg-white/10 px-4 py-2 text-[14px] font-semibold hover:bg-white/15">
            Niveles y liga de toda la escuela →
          </Link>
        </div>
        {t.rows.length === 0 ? (
          <p className="mt-3 text-white/65">Aún no hay nadie en esta división.</p>
        ) : (
          <ol className="mt-4 space-y-1.5">
            {t.rows.map((r, i) => {
              const z = ZONE[r.zone];
              return (
                <li key={r.user_id} className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${r.user_id === user.id ? "ring-2 ring-white/70" : ""}`} style={{ background: z.bg }}>
                  <span className="w-6 text-center font-bold text-white/60">{i + 1}</span>
                  <Avatar user={{ id: r.user_id, name: r.name, avatar: r.avatar }} size={34} />
                  <span className="flex-1 truncate text-[15px] font-medium">{r.name}</span>
                  <span className="text-[13px] font-semibold" style={{ color: z.color }}>
                    {r.zone === "up" ? "⬆️ " : r.zone === "down" ? "⬇️ " : ""}
                    {z.label}
                  </span>
                  <b className="w-14 text-right tabular-nums">{r.coins}</b>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </GameScreen>
  );
}
