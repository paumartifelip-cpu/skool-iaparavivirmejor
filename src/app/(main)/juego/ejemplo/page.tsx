import Image from "next/image";
import { notFound } from "next/navigation";
import Coin from "@/components/rewards/coins/Coin";
import VmHome from "@/components/vm/VmHome";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { GOALS } from "@/lib/game/game-path";
import { abilityOf, mapView, WORLD } from "@/lib/game/vm";
import { citiesOf } from "@/lib/game/vm-city-names";
import { abilityText, cityCoins, PRIZE, prizeMult, rankFor, rankName, rankXp, scaled, TEAM_IDS, TEAMS, XP, type TeamId } from "@/lib/game/vm-rules";
import { flag } from "@/lib/game/world-rules";

export const metadata = { title: "Ejemplo: un alumno a los 6 meses" };

/**
 * Solo para el administrador: cómo se ve el juego de un alumno normal a los 6 meses.
 * Todo es inventado y se calcula aquí mismo: no se guarda nada ni toca el mapa de verdad.
 */

// Un alumno normal (4 lecciones a la semana, 2 partidas al día), 26 semanas
const LESSONS = 104;
const PLAYED = 360;
const WINS = 190;
const DAYS = 150;
const COURSES = 3;
const STREAK = 23;
const COINS = 845;
const ME: TeamId = "azul";

/** Un número fijo a partir de un texto (para que el ejemplo salga siempre igual). */
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);

/** Reparto inventado del mapa: cada equipo fuerte en su zona, y un 40 % del mundo aún libre. */
const ZONES: Record<string, [TeamId, number][]> = {
  EU: [["azul", 60], ["rojo", 10], ["verde", 10]],
  SA: [["azul", 50], ["rojo", 25], ["amarillo", 5]],
  NA: [["rojo", 40], ["azul", 15]],
  AF: [["verde", 45], ["amarillo", 10], ["azul", 5]],
  AS: [["amarillo", 40], ["verde", 15], ["rojo", 5]],
  OC: [["amarillo", 30], ["azul", 10]],
};

export default async function EjemploPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();

  const byId = new Map(WORLD.map((c) => [c.id, c]));
  const countries = (await mapView(null)).countries.map((c) => {
    const w = byId.get(c.id)!;
    let roll = hash(c.id) % 100;
    let owner: TeamId | null = null;
    for (const [t, pct] of ZONES[w.c] ?? []) {
      if (roll < pct) {
        owner = t;
        break;
      }
      roll -= pct;
    }
    if (c.capital) owner = TEAM_IDS.find((t) => TEAMS[t].capital === c.id) ?? owner;
    return { ...c, owner, defense: owner ? 1 + (hash(c.id + "d") % c.max) : 0, progress: owner ? 0 : hash(c.id + "p") % 3 };
  });
  const score = TEAM_IDS.map((t) => ({ t, n: countries.filter((c) => c.owner === t).length })).sort((a, b) => b.n - a.n);
  const mine = countries.filter((c) => c.owner === ME);

  // Su rango con la fórmula de verdad
  const xp = LESSONS * XP.lesson + WINS * XP.win + PLAYED * XP.played + DAYS * XP.day;
  const rank = rankFor(xp);
  const rn = rankName(rank);
  const pct = ((xp - rankXp(rank)) / (rankXp(rank + 1) - rankXp(rank))) * 100;

  // Sus personajes: de verdad, pero elegidos al azar fijo (27 de todos)
  const all = await db
      .prepare(
        `SELECT k.id, k.name, COALESCE(k.image, c.cover) AS image, k.rarity, k.ability, c.shelf, k.course_id
       FROM cards k LEFT JOIN courses c ON c.id = k.course_id WHERE k.active = 1 AND (k.course_id IS NULL OR c.published = 1)`,
      )
      .all() as { id: string; name: string; image: string | null; rarity: string; ability: string; shelf: string | null; course_id: string | null }[];
  const owned = [...all].sort((a, b) => hash(a.id) - hash(b.id)).slice(0, 27).map((c, i) => {
    const level = i < 2 ? 5 : i < 6 ? 3 + (hash(c.id) % 2) : i < 14 ? 2 : 1;
    const version = i === 0 ? "Icono" : i < 4 ? "Oro" : "Normal";
    const ab = abilityOf(c);
    return { ...c, level, version, text: ab ? abilityText(ab, level) : null, copies: hash(c.id + "c") % 4 };
  });
  const five = owned.slice(0, 5);

  // Sus ciudades (en países de su equipo)
  const cities = mine
    // Las que puede pagarse a los 6 meses: países medianos
    .filter((c) => citiesOf(c.id).length && [2, 3].includes(byId.get(c.id)!.t))
    .sort((a, b) => byId.get(b.id)!.t - byId.get(a.id)!.t || a.id.localeCompare(b.id))
    .slice(0, 4)
    .map((c) => ({ country: c.id, name: citiesOf(c.id)[0], coins: cityCoins(byId.get(c.id)!.t, 0) }));

  const league = [
    ["Marta G.", 61],
    ["Jordi P.", 57],
    ["Ana R.", 52],
    ["Lucía (tú)", 49],
    ["Pablo S.", 44],
    ["Carmen L.", 40],
  ] as const;

  return (
    <div className="space-y-12">
      <p className="rounded-[22px] bg-[#ffd60a]/15 p-5 text-[16px] ring-1 ring-[#ffd60a]/40">
        👀 <b>Ejemplo inventado</b> (solo lo ves tú): así se vería el juego de <b>Lucía</b>, una alumna normal, a los <b>6 meses</b> de entrar en la escuela.
        Unas 4 lecciones a la semana y 2 partidas al día. Nada de esto es real ni se guarda.
      </p>

      {/* Quién es */}
      <section className="flex flex-wrap items-center gap-6 rounded-[32px] bg-white/[.05] p-6 ring-1 ring-white/10 sm:p-8">
        <span className="grid h-24 w-24 place-items-center rounded-full bg-[linear-gradient(160deg,#0a84ff,#5b2be0)] text-[40px] font-semibold">L</span>
        <div className="min-w-0 flex-1">
          <h1 className="text-[36px] font-bold tracking-[-0.03em]">Lucía</h1>
          <p className="mt-1 text-[16px] text-white/65">
            <span style={{ color: TEAMS[ME].color }}>● Equipo {TEAMS[ME].name}</span> · en la escuela desde hace 6 meses
          </p>
          <div className="mt-3 flex max-w-[420px] items-center gap-3">
            <span className="text-[28px]">{rn.emoji}</span>
            <div className="flex-1">
              <p className="text-[17px] font-semibold">Rango {rn.label}</p>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: rn.color }} />
              </div>
              <p className="mt-1 text-[13px] text-white/55">
                {xp.toLocaleString("es-ES")} puntos de rango · cada victoria le da {scaled(PRIZE.win, rank)} monedas (×{prizeMult(rank).toFixed(1)})
              </p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-6 text-center">
          {[
            ["🔥", `${STREAK}`, "días de racha"],
            ["📘", `${LESSONS}`, "lecciones"],
            ["🎓", `${COURSES}`, "cursos (certificados)"],
            ["⚔️", `${PLAYED}`, "partidas"],
            ["🏆", `${WINS}`, "victorias"],
            ["", COINS.toLocaleString("es-ES"), "monedas"],
          ].map(([e, n, l]) => (
            <div key={l}>
              <p className="text-[24px] font-bold tabular-nums">
                {e || <Coin size={20} />} {n}
              </p>
              <p className="text-[12px] text-white/50">{l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Objetivos */}
      <section className="grid gap-3 md:grid-cols-3">
        <div className="rounded-[22px] bg-[#30d158]/15 p-5 ring-1 ring-[#30d158]/40">
          <p className="text-[13px] font-semibold uppercase tracking-[.18em] text-white/60">Primeros pasos</p>
          <p className="mt-1 text-[20px] font-bold">
            ✓ {GOALS.length} de {GOALS.length} hechos
          </p>
          <p className="text-[14px] text-white/60">Los acabó en su tercera semana: tiene todo el juego abierto.</p>
        </div>
        <div className="rounded-[22px] bg-white/[.05] p-5 ring-1 ring-white/10">
          <p className="text-[13px] font-semibold uppercase tracking-[.18em] text-white/60">Hoy</p>
          <p className="mt-1 text-[20px] font-bold">Misiones 2 de 3</p>
          <p className="text-[14px] text-white/60">Le falta «Comenta en la comunidad» para el cofre sorpresa.</p>
        </div>
        <div className="rounded-[22px] bg-white/[.05] p-5 ring-1 ring-white/10">
          <p className="text-[13px] font-semibold uppercase tracking-[.18em] text-white/60">Misión de la semana</p>
          <p className="mt-1 text-[20px] font-bold">Gana 8 partidas · 5/8</p>
          <p className="text-[14px] text-white/60">Premio: 30 monedas.</p>
        </div>
      </section>

      {/* El mapa */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-[28px] font-bold tracking-[-0.02em]">El mapa a los 6 meses</h2>
          <p className="text-[15px] text-white/60">
            {score.map((s) => `${TEAMS[s.t].name} ${s.n}`).join(" · ")} · libres {countries.filter((c) => !c.owner).length}
          </p>
        </div>
        <VmHome countries={countries} myTeam={ME} almost={[]} canAttack={false} canReto={false} attacksLeft={0} admin={false} />
      </section>

      {/* Mi equipo */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-[28px] font-bold tracking-[-0.02em]">Sus 5</h2>
          <p className="text-[15px] text-white/60">
            Colección: {owned.length} de {all.length} personajes · 1 Icono · 3 Oro
          </p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {five.map((c) => (
            <div key={c.id} className={`overflow-hidden rounded-[20px] bg-white/[.05] ring-2 ${c.version === "Icono" ? "ring-[#ff375f]" : c.version === "Oro" ? "ring-[#ffcd2e]" : "ring-white/10"}`}>
              <div className="relative aspect-[3/4]">
                {c.image && <Image src={c.image} alt={c.name} fill sizes="240px" unoptimized className="object-cover" />}
                <span className="absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[12px] font-bold">
                  {c.version === "Icono" ? "🌟 Icono" : c.version === "Oro" ? "✨ Oro" : "Normal"} · Nv {c.level}
                </span>
              </div>
              <div className="p-3">
                <b className="block truncate text-[15px]">{c.name}</b>
                <span className="block text-[13px] leading-snug text-white/60">{c.text}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-11">
          {owned.slice(5).map((c) => (
            <div key={c.id} className="relative aspect-[3/4] overflow-hidden rounded-[12px] bg-white/[.05] ring-1 ring-white/10" title={`${c.name} · Nv ${c.level}`}>
              {c.image && <Image src={c.image} alt={c.name} fill sizes="100px" unoptimized className="object-cover" />}
              {c.copies > 0 && <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 text-[11px] font-bold">×{c.copies}</span>}
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* La Liga */}
        <section className="rounded-[28px] bg-white/[.05] p-6 ring-1 ring-white/10">
          <h2 className="text-[24px] font-bold">🏆 La Liga · División Oro</h2>
          <p className="mt-1 text-[14px] text-white/60">Esta semana va 4.ª: los 3 primeros suben a Platino.</p>
          <ol className="mt-4 space-y-2">
            {league.map(([name, pts], i) => (
              <li key={name} className={`flex items-center gap-3 rounded-[14px] px-3 py-2 ${name.includes("tú") ? "bg-[#0a84ff]/20 ring-1 ring-[#0a84ff]/50" : ""}`}>
                <span className="w-6 tabular-nums text-white/50">{i + 1}</span>
                <span className="flex-1 font-medium">{name}</span>
                <span className="tabular-nums text-white/70">{pts} puntos</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Ciudades */}
        <section className="rounded-[28px] bg-white/[.05] p-6 ring-1 ring-white/10">
          <h2 className="text-[24px] font-bold">🏙️ Sus ciudades</h2>
          <p className="mt-1 text-[14px] text-white/60">En países de su equipo. Dan monedas cada día mientras sean vuestros.</p>
          <ul className="mt-4 space-y-2">
            {cities.map((c) => (
              <li key={c.country} className="flex items-center gap-3 rounded-[14px] bg-white/[.04] px-3 py-2.5">
                <span className="text-[22px]">{flag(c.country)}</span>
                <span className="flex-1 font-medium">{c.name}</span>
                <span className="flex items-center gap-1 text-white/75">
                  +{c.coins} <Coin size={14} /> al día
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[14px] text-white/60">
            Próximo objetivo grande: comprar a un personaje de 2.500 monedas (le faltan unas 3 semanas de juego).
          </p>
        </section>
      </div>
    </div>
  );
}
