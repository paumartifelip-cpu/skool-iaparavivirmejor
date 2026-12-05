"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import VmGlobe, { type GlobeCountry } from "./VmGlobe";
import { vmAttack } from "@/lib/client-actions";
import { sounds } from "@/lib/fx";
import WORLD_DATA from "@/lib/world-data.json";
import { flag, type Country } from "@/lib/world-rules";
import { TEAMS, type TeamId } from "@/lib/vm-rules";

const NAMES = new Map((WORLD_DATA as Country[]).map((c) => [c.id, c.name]));
const TIER = new Map((WORLD_DATA as Country[]).map((c) => [c.id, c.t]));
const TIER_NAME = ["", "Pequeño", "Mediano", "Grande", "Muy grande", "Enorme"];

export type Almost = {
  id: string;
  name: string;
  owner: TeamId | null;
  done: number;
  max: number;
};

/** La portada del juego: el globo, «A punto de caer» y la ficha del país que tocas. */
export default function VmHome({
  countries,
  myTeam,
  almost,
  canAttack,
  canReto,
  attacksLeft,
  admin,
}: {
  countries: GlobeCountry[];
  myTeam: TeamId | null;
  almost: Almost[];
  canAttack: boolean;
  canReto: boolean;
  attacksLeft: number;
  admin: boolean;
}) {
  const router = useRouter();
  const [sel, setSel] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const byId = new Map(countries.map((c) => [c.id, c]));
  const c = sel ? byId.get(sel) : null;

  function choose(id: string) {
    setSel(id);
    setFocus(id);
    setError(null);
  }
  function attack() {
    if (!sel) return;
    setError(null);
    start(async () => {
      try {
        const r = await vmAttack(sel);
        sounds.pop();
        router.push(`/juego/ataque/${r.id}`);
      } catch (e) {
        sounds.wrong();
        setError((e as Error).message);
      }
    });
  }

  // Pantalla completa: la página de debajo no se mueve y Esc sale
  useEffect(() => {
    if (!full) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", key);
    return () => {
      html.style.overflow = prev;
      window.removeEventListener("keydown", key);
    };
  }, [full]);

  let status = "";
  let action: "attack" | null = null;
  if (c) {
    if (c.capital) status = `Capital del equipo ${TEAMS[c.owner!].name}. No se puede atacar.`;
    else if (c.owner && c.owner === myTeam) status = `Es de tu equipo · aguanta ${c.defense} de ${c.max}`;
    else if (c.owner) {
      status = `Del equipo ${TEAMS[c.owner].name} · aguanta ${c.defense} de ${c.max}`;
      if (canReto) action = "attack";
      else if (myTeam) status += ". Podrás retarlo cuando ganes 3 ataques.";
    } else {
      status = myTeam ? (c.progress ? `Libre · tu equipo lleva ${c.progress} de ${c.max}` : `Libre · hacen falta ${c.max} victorias`) : `Libre · ${c.max} de defensa`;
      action = "attack";
    }
    if (!canAttack) action = null;
  }

  return (
    <div className="space-y-6">
      {almost.length > 0 && (
        <section>
          <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">A punto de caer</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {almost.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => choose(a.id)}
                className={`group rounded-[22px] bg-white/[.06] p-4 text-left ring-1 transition duration-300 hover:-translate-y-0.5 hover:bg-white/[.1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
                  sel === a.id ? "ring-white shadow-[0_0_0_4px_rgba(255,255,255,.12),0_20px_50px_-20px_rgba(77,141,255,.6)]" : "ring-white/10"
                }`}
              >
                <span className="flex items-center justify-between">
                  <span className="text-[17px] font-semibold">
                    {flag(a.id)} {a.name}
                  </span>
                  <span className="text-[15px] tabular-nums text-white/60">
                    {a.done}/{a.max}
                  </span>
                </span>
                <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-white/10">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${(a.done / a.max) * 100}%`,
                      background: myTeam ? TEAMS[myTeam].color : "#fff",
                    }}
                  />
                </span>
                <span className="mt-2 block text-[13px] text-white/50">{a.owner ? `Del equipo ${TEAMS[a.owner].name}` : "Libre"}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {(() => {
        const map = (
          <>
            <VmGlobe countries={countries} myTeam={myTeam} selected={sel} onSelect={choose} focus={focus} />
            <button
              type="button"
              onClick={() => {
                sounds.pop();
                setFull((f) => !f);
              }}
              className="absolute right-4 top-4 rounded-full bg-white/10 px-4 py-2 text-[14px] font-medium text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              {full ? "✕ Salir" : <>⛶<span className="hidden sm:inline"> Pantalla completa</span></>}
            </button>
            {!c && (
              <p className="pointer-events-none absolute left-1/2 top-5 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/50 px-4 py-1.5 text-[14px] text-white/70 backdrop-blur">
                Toca un país
              </p>
            )}
            {c && (
              <div className="absolute inset-x-3 bottom-3 rounded-[24px] bg-[#0c1222]/90 p-5 ring-1 ring-white/15 backdrop-blur-xl sm:left-5 sm:right-auto sm:w-[360px]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[13px] text-white/50">{TIER_NAME[TIER.get(c.id) ?? 1]}</p>
                    <h2 className="mt-0.5 text-[24px] font-semibold tracking-[-0.02em]">
                      {flag(c.id)} {NAMES.get(c.id)}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSel(null)}
                    className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white/70 hover:bg-white/20"
                    aria-label="Cerrar"
                  >
                    ×
                  </button>
                </div>
                <p className="mt-2 text-[15px] leading-snug text-white/75">{status}</p>
                {(c.owner || c.progress > 0) && !c.capital && (
                  <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-white/10">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${((c.owner ? c.defense : c.progress) / c.max) * 100}%`,
                        background: c.owner ? TEAMS[c.owner].color : myTeam ? TEAMS[myTeam].color : "#fff",
                      }}
                    />
                  </span>
                )}
                {action === "attack" && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={attack}
                    className="mt-4 w-full rounded-full vm-white py-3.5 text-[16px] font-semibold transition hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(255,255,255,.35)] disabled:opacity-60"
                  >
                    {pending ? "Preparando…" : c.owner ? "Retar" : "Atacar"}
                  </button>
                )}
                {c && !c.capital && c.owner !== myTeam && !canAttack && !admin && myTeam && (
                  <p className="mt-3 text-[14px] text-white/55">{attacksLeft <= 0 ? "Ya has hecho tus ataques de hoy. Mañana, más." : ""}</p>
                )}
                {admin && <p className="mt-3 text-[13px] text-white/45">Los administradores miran, pero no atacan.</p>}
                {error && <p className="mt-3 text-[14px] text-[#ff8a80]">{error}</p>}
              </div>
            )}
          </>
        );
        return full ? (
          createPortal(<div className="fixed inset-0 z-[150] h-[100dvh] overflow-hidden bg-[#05080f] text-white">{map}</div>, document.body)
        ) : (
          <section className="relative h-[calc(100dvh-150px)] max-h-[900px] min-h-[440px] overflow-hidden rounded-[32px] bg-[#05080f] ring-1 ring-white/10">{map}</section>
        );
      })()}
      {!myTeam && !admin && (
        <p className="text-center text-white/60">
          <Link href="/juego" className="underline">
            Recarga
          </Link>{" "}
          para unirte a un equipo.
        </p>
      )}
    </div>
  );
}
