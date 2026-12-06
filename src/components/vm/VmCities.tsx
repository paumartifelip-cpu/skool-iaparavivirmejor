"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Coin from "@/components/coins/Coin";
import { vmBuyCity, vmClaimCities } from "@/lib/client-actions";
import { sounds } from "@/lib/fx";
import { flag } from "@/lib/world-rules";
import { CITIES, CITY_KINDS, TEAMS, type CityKind, type TeamId } from "@/lib/vm-rules";
import type { CityCountry } from "@/lib/vm-cities";

type View = {
  team: TeamId | null;
  countries: CityCountry[];
  occupied: { country: string; name: string; kind: CityKind; by: TeamId | null }[];
  active: number;
  pending: { coins: number; packs: number };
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

  // Las 4 ciudades y qué hacen (se ve siempre, también con candado)
  const kinds = (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {CITY_KINDS.map((k) => (
        <div key={k} className="rounded-[22px] p-5 ring-1 ring-white/10" style={{ background: CITIES[k].bg }}>
          <span className="text-[40px] leading-none">{CITIES[k].emoji}</span>
          <p className="mt-3 text-[18px] font-semibold">{CITIES[k].name}</p>
          <p className="mt-1 text-[14px] leading-snug text-white/75">{CITIES[k].text}</p>
        </div>
      ))}
    </div>
  );

  if (locked)
    return (
      <div className="space-y-8">
        <div className="flex flex-col items-center rounded-[28px] bg-white/[.05] px-6 py-12 text-center ring-1 ring-white/10">
          <span className="text-[56px]">🔒</span>
          <h2 className="mt-3 text-[28px] font-semibold tracking-[-0.02em]">Se abre cuando tu equipo conquiste un país</h2>
          <p className="mt-2 max-w-[520px] text-[16px] text-white/65">Conquistad vuestro primer país en el mapa y podrás comprar ciudades en él. Cada ciudad te da una ventaja.</p>
          <Link href="/juego" className="mt-6 rounded-full vm-white px-6 py-3 text-[16px] font-semibold transition hover:scale-[1.03]">
            Ir al mapa
          </Link>
        </div>
        <section>
          <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Las ciudades que podrás comprar</p>
          <div className="mt-4 opacity-80">{kinds}</div>
        </section>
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
            {p.coins || p.packs ? (
              <>
                Para recoger:
                {p.coins > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Coin /> {p.coins}
                  </span>
                )}
                {p.packs > 0 && <span>🎁 {p.packs === 1 ? "1 sobre" : `${p.packs} sobres`}</span>}
              </>
            ) : (
              "Nada que recoger ahora. Vuelve mañana."
            )}
          </p>
        </div>
        <button
          type="button"
          disabled={pending || (!p.coins && !p.packs)}
          onClick={() => run(() => vmClaimCities(), "¡Recogido! Los sobres los abres en Personajes.")}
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
                Defensa {c.defense} de {c.max}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {c.cities.map((ci) => (
                <div key={ci.kind} className={`ps-sel flex flex-col rounded-[20px] p-4 ring-1 ring-white/10 ${ci.have ? "" : "opacity-95"}`} style={{ background: CITIES[ci.kind].bg }}>
                  <div className="flex items-start justify-between">
                    <span className="text-[34px] leading-none">{CITIES[ci.kind].emoji}</span>
                    {ci.have && <span className="rounded-full vm-white px-2.5 py-0.5 text-[12px] font-bold">✓ Tuya</span>}
                  </div>
                  <p className="mt-2 text-[16px] font-semibold">
                    {CITIES[ci.kind].name} <span className="font-normal text-white/60">de {c.name}</span>
                  </p>
                  <p className="mt-1 flex-1 text-[13px] leading-snug text-white/70">{CITIES[ci.kind].text}</p>
                  {!ci.have && (
                    <button
                      type="button"
                      disabled={pending || coins < ci.price}
                      onClick={() => run(() => vmBuyCity(c.id, ci.kind), `${CITIES[ci.kind].emoji} ¡${CITIES[ci.kind].name} de ${c.name} es tuya!`)}
                      className="mt-3 flex items-center justify-center gap-1.5 rounded-full bg-[#0a72ef] py-2.5 text-[14px] font-semibold transition hover:bg-[#1f84ff] disabled:bg-white/15 disabled:text-white/50"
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
              <span key={`${o.country}:${o.kind}`} className="rounded-full bg-white/[.06] px-4 py-2 text-[14px] text-white/75 ring-1 ring-white/10">
                {CITIES[o.kind].emoji} {CITIES[o.kind].name} de {o.name} {o.by ? `· de ${TEAMS[o.by].emoji} ${TEAMS[o.by].name}` : "· libre"}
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
