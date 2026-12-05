import Image from "next/image";
import Link from "next/link";
import VmNav from "@/components/vm/VmNav";
import { ACHIEVEMENTS, earnedAchievements, streakOf } from "@/lib/achievements";
import { requireUser } from "@/lib/auth";
import { balanceOf } from "@/lib/coins";
import { db } from "@/lib/db";
import { countryName, ensureMember, unlocksOf } from "@/lib/vm";
import { protectorsOf } from "@/lib/vm-cards";
import { duoState } from "@/lib/vm-duo";
import { TEAMS } from "@/lib/vm-rules";
import WORLD_DATA from "@/lib/world-data.json";
import { flag, type Country } from "@/lib/world-rules";

export const metadata = { title: "Tu pasaporte" };

const TOTAL = (WORLD_DATA as Country[]).filter((c) => c.g.length).length;

/** Tu pasaporte: un sello por cada país donde has ganado, tus números, tus rachas y tus logros. */
export default async function PasaportePage() {
  const user = await requireUser();
  const team = ensureMember(user);
  const open = unlocksOf(user);
  const stamps = db
    .prepare("SELECT country, MIN(created_at) AS first, COUNT(*) AS n FROM vm_attacks WHERE user_id = ? AND won = 1 GROUP BY country ORDER BY first")
    .all(user.id) as { country: string; first: string; n: number }[];
  const one = (sql: string, ...a: string[]) => (db.prepare(sql).get(...a) as { n: number }).n;
  const wins = one("SELECT COUNT(*) AS n FROM vm_attacks WHERE user_id = ? AND won = 1", user.id);
  const conquests = one("SELECT COUNT(*) AS n FROM vm_log WHERE user_id = ? AND kind IN ('conquista', 'robo')", user.id);
  const defenses = one("SELECT COUNT(*) AS n FROM vm_attacks WHERE def_by = ? AND status = 'terminado' AND won = 0", user.id);
  const streak = streakOf(user.id);
  const duo = open.social ? duoState(user.id) : null;
  const earned = new Set(earnedAchievements(user.id).map((a) => a.code));
  const shown = ACHIEVEMENTS.filter((a) => !a.egg && (!a.secret || earned.has(a.code)));
  const got = shown.filter((a) => earned.has(a.code));

  const label = "text-[13px] font-medium uppercase tracking-[.2em] text-white/45";
  return (
    <div className="space-y-14">
      <VmNav current="pasaporte" team={team} coins={balanceOf(user.id)} shop={open.tienda} cards={open.personajes} />

      {/* Portada del pasaporte */}
      <section className="flex flex-wrap items-center gap-6">
        <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-[30px] bg-white/10 ring-2" style={{ boxShadow: team ? `0 0 40px -6px ${TEAMS[team].color}` : undefined, borderColor: team ? TEAMS[team].color : undefined }}>
          {user.avatar ? <Image src={user.avatar} alt="" fill sizes="112px" unoptimized className="object-cover" /> : <span className="grid h-full place-items-center text-[44px] font-semibold">{user.name[0]}</span>}
        </div>
        <div>
          <p className={label}>Pasaporte</p>
          <h1 className="mt-1 text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[56px]">{user.name}</h1>
          {team && (
            <p className="mt-2 flex items-center gap-2 text-[17px] text-white/70">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: TEAMS[team].color }} /> Equipo {TEAMS[team].name}
            </p>
          )}
        </div>
      </section>

      {/* Números */}
      <section className="grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
        {[
          [String(stamps.length), `sellos de ${TOTAL} países`],
          [String(wins), wins === 1 ? "victoria" : "victorias"],
          [String(conquests), conquests === 1 ? "país conquistado por ti" : "países conquistados por ti"],
          [String(defenses), defenses === 1 ? "país defendido" : "países defendidos"],
        ].map(([n, t]) => (
          <div key={t}>
            <p className="text-[44px] font-light leading-none tabular-nums">{n}</p>
            <p className="mt-2 text-[15px] text-white/55">{t}</p>
          </div>
        ))}
      </section>

      {/* Sellos */}
      <section>
        <p className={label}>Tus sellos</p>
        <p className="mt-1 text-[15px] text-white/55">Cada país donde ganas un ataque te pone su sello.</p>
        {stamps.length ? (
          <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
            {stamps.map((s, i) => (
              <div
                key={s.country}
                className="flex aspect-square flex-col items-center justify-center rounded-full border-2 border-dashed border-white/25 bg-white/[.04] text-center"
                style={{ transform: `rotate(${((i * 37) % 17) - 8}deg)` }}
              >
                <span className="text-[34px] leading-none">{flag(s.country)}</span>
                <span className="mt-1 max-w-[90%] truncate text-[12px] font-medium text-white/80">{countryName(s.country)}</span>
                {s.n > 1 && <span className="text-[11px] text-white/45">×{s.n}</span>}
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-[16px] text-white/70">
            Aún no tienes sellos.{" "}
            <Link href="/juego" className="underline">
              Ataca tu primer país
            </Link>
            .
          </p>
        )}
      </section>

      {/* Rachas */}
      <section>
        <p className={label}>Tus rachas</p>
        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-[32px] font-light tabular-nums">🔥 {streak.current}</p>
            <p className="mt-1 text-[15px] text-white/60">
              {streak.current === 1 ? "día" : "días"} seguidos haciendo una lección o un ataque · tu mejor: {streak.best}
              {open.racha && protectorsOf(user.id) > 0 ? ` · 🛡️ ${protectorsOf(user.id)} protectores` : ""}
            </p>
          </div>
          <div>
            {duo?.kind === "activa" ? (
              <>
                <p className="text-[32px] font-light tabular-nums">🤝 {duo.days}</p>
                <p className="mt-1 text-[15px] text-white/60">racha con {duo.with}: sube cada día que jugáis los dos</p>
              </>
            ) : (
              <>
                <p className="text-[32px] font-light text-white/40">🤝 —</p>
                <p className="mt-1 text-[15px] text-white/60">
                  {open.social ? (
                    <>
                      Racha con un compañero de equipo: invítalo desde el{" "}
                      <Link href="/juego" className="underline">
                        mapa
                      </Link>
                      .
                    </>
                  ) : (
                    "La racha con un compañero de equipo se abre cuando llevas 7 días jugando."
                  )}
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Logros */}
      <section>
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className={label}>Tus logros</p>
            <p className="mt-1 text-[15px] text-white/55">
              {got.length} de {shown.length}
            </p>
          </div>
          <Link href="/logros" className="text-[15px] text-white/70 hover:text-white">
            Ver todos →
          </Link>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {(got.length ? got : shown.slice(0, 8)).map((a) => (
            <span key={a.code} className={`rounded-full px-4 py-2 text-[15px] ring-1 ${earned.has(a.code) ? "bg-white/10 ring-white/20" : "bg-white/[.03] text-white/40 ring-white/10"}`}>
              {a.emoji} {a.name}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
