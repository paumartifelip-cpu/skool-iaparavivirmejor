"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Coin from "@/components/rewards/coins/Coin";
import { vmBuyCity, vmClaimCities } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { flag } from "@/lib/game/world-rules";
import { TEAMS, type TeamId } from "@/lib/game/vm-rules";
import type { CityCountry } from "@/lib/game/vm-cities";

type View = {
  team: TeamId | null;
  countries: CityCountry[];
  occupied: { country: string; name: string; countryName: string; by: TeamId | null }[];
  active: number;
  pending: { coins: number; perDay: number };
};

/** Ciudades: compras ciudades en los países de tu equipo y cada una te da una ventaja. */
export default function VmCities({ view, coins, focus, locked }: { view: View; coins: number; focus?: string; locked: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  function run(fn: () => Promise<unknown>, ok: string) {
    setToast(null);
    start(async () => {
      try {
        await fn();
        sounds.coins();
        setToast({ ok: true, text: ok });
        router.refresh();
      } catch (e) {
        sounds.wrong();
        setToast({ ok: false, text: (e as Error).message });
      }
    });
  }

  if (locked)
    return (
      <div className="space-y-8">
        <div className="flex flex-col items-center rounded-[28px] bg-white/[.05] px-6 py-12 text-center ring-1 ring-white/10">
          <span className="text-[56px]">🔒</span>
          <h2 className="mt-3 text-[28px] font-semibold tracking-[-0.02em]">Se abre cuando tu equipo conquiste un país</h2>
          <p className="mt-2 max-w-[520px] text-[16px] text-white/65">Conquistad vuestro primer país en el mapa y podrás comprar sus ciudades. Cada ciudad te da monedas todos los días.</p>
          <Link href="/juego" className="mt-6 rounded-full vm-white px-6 py-3 text-[16px] font-semibold transition hover:scale-[1.03]">
            Ir al mapa
          </Link>
        </div>
      </div>
    );

  const p = view.pending;
  return (
    <div className="space-y-10">
      {/* Recoger */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[26px] bg-[linear-gradient(120deg,#3a2300,#1b1240)] p-6 ring-1 ring-white/15">
        <div>
          <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/50">Tus ciudades · {view.active} funcionando</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-[22px] font-semibold">
            {p.coins ? (
              <>
                Para recoger:
                <span className="inline-flex items-center gap-1">
                  <Coin /> {p.coins}
                </span>
              </>
            ) : (
              "Nada que recoger ahora. Vuelve mañana."
            )}
          </p>
          <p className="mt-1 text-[14px] text-white/55">
            Tus ciudades te dan {p.perDay} monedas al día. Se guardan hasta 3 días.
          </p>
        </div>
        <button
          type="button"
          disabled={pending || !p.coins}
          onClick={() => run(() => vmClaimCities(), `¡Recogido! +${p.coins} monedas`)}
          className="rounded-full vm-white px-7 py-3.5 text-[16px] font-semibold transition hover:scale-[1.03] disabled:bg-white/15 disabled:text-white/45"
        >
          Recoger
        </button>
      </section>

      {/* Países del equipo */}
      <section className="space-y-5">
        <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">
          Países de tu equipo {view.team ? `(${TEAMS[view.team].name})` : ""} · {view.countries.length}
        </p>
        {view.countries.map((c) => (
          <div
            key={c.id}
            id={`pais-${c.id}`}
            className={`scroll-mt-40 rounded-[26px] bg-white/[.05] p-5 ring-1 ${focus === c.id ? "ring-2 ring-[#0a84ff]" : "ring-white/10"}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[22px] font-semibold">
                {flag(c.id)} {c.name}
              </h3>
              <span className="text-[14px] text-white/55">
                Para quitároslo: {c.defense === 1 ? "1 victoria" : `${c.defense} victorias`}
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {c.cities.map((ci) => (
                <div key={ci.name} className="ps-sel flex items-center gap-4 rounded-[20px] bg-[linear-gradient(150deg,#123a6b,#0b1430)] p-4 ring-1 ring-white/10">
                  <span className="text-[36px] leading-none">🏙️</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[18px] font-semibold">{ci.name}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[14px] text-white/70">
                      +{ci.coins} <Coin size={13} /> al día
                    </p>
                  </div>
                  {ci.have ? (
                    <span className="rounded-full vm-white px-3 py-1 text-[13px] font-bold">✓ Tuya</span>
                  ) : (
                    <button
                      type="button"
                      disabled={pending || coins < ci.price}
                      onClick={() => run(() => vmBuyCity(c.id, ci.name), `🏙️ ¡${ci.name} es tuya!`)}
                      className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#0a72ef] px-4 py-2.5 text-[14px] font-semibold transition hover:bg-[#1f84ff] disabled:bg-white/15 disabled:text-white/50"
                    >
                      Comprar · <Coin /> {ci.price}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {view.occupied.length > 0 && (
        <section>
          <p className="text-[13px] font-medium uppercase tracking-[.2em] text-[#ff453a]">Ciudades ocupadas · no funcionan</p>
          <p className="mt-1 text-[15px] text-white/60">Os quitaron estos países. Recuperadlos y tus ciudades vuelven a funcionar.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {view.occupied.map((o) => (
              <span key={`${o.country}:${o.name}`} className="rounded-full bg-white/[.06] px-4 py-2 text-[14px] text-white/75 ring-1 ring-white/10">
                🏙️ {o.name} ({o.countryName}) {o.by ? `· de ${TEAMS[o.by].emoji} ${TEAMS[o.by].name}` : "· libre"}
              </span>
            ))}
          </div>
        </section>
      )}

      {toast && (
        <div
          role="status"
          className={`vm-in fixed inset-x-3 bottom-24 z-[90] mx-auto max-w-[520px] rounded-[20px] px-5 py-4 text-center text-[15px] font-medium shadow-2xl ring-1 backdrop-blur-xl sm:bottom-6 ${
            toast.ok ? "bg-[#0c1a12]/95 text-white ring-[#30d158]/40" : "bg-[#1a0c0c]/95 text-white ring-[#ff453a]/40"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
