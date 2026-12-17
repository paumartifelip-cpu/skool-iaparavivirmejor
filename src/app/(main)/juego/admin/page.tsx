import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import Avatar from "@/components/ui/Avatar";
import Bola, { type BolaName } from "@/components/ui/Bola";
import VmAdminMove from "@/components/vm/VmAdminMove";
import VmAdminQuestions from "@/components/vm/VmAdminQuestions";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { serverTime } from "@/lib/rewards/coins";
import { continentControl, countryName, mapView, mondaySheet, teamMembers, vmTick } from "@/lib/game/vm";
import { QUESTIONS, TEAMS, TEAM_IDS, type TeamId } from "@/lib/game/vm-rules";
import { CONTINENTS, flag, type ContinentId } from "@/lib/game/world-rules";

export const metadata = { title: "Panel del juego" };

const PER = 30;
// Panel en claro, del mismo color que «Cómo se juega» (Pau, 17-12-2026)
const BG = "#eef4fb";
const INK = "#14161f";
const INK2 = "#4a5163";
const card = "rounded-[24px] bg-white p-5 shadow-[0_8px_24px_-18px_rgba(20,40,90,.35)] ring-1 ring-black/[.06]";

const ESTADOS = [
  { id: "pendiente", name: "Por revisar" },
  { id: "aprobada", name: "Aprobadas" },
  { id: "rechazada", name: "Rechazadas" },
] as const;

const TABS = [
  { id: "preguntas", name: "Preguntas", icon: "cursos" },
  { id: "directo", name: "Directo", icon: "calendario" },
  { id: "mapa", name: "Mapa", icon: "b-mapa" },
  { id: "retos", name: "Retos", icon: "batalla" },
  { id: "equipos", name: "Equipos", icon: "b-equipo" },
] as const satisfies readonly { id: string; name: string; icon: BolaName }[];
type Tab = (typeof TABS)[number]["id"];

const url = (p: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, val] of Object.entries(p)) if (val !== undefined) q.set(k, String(val));
  const s = q.toString();
  return s ? `/juego/admin?${s}` : "/juego/admin";
};

/** Panel del juego, solo para administradores: preguntas, hoja del lunes, mapa, retos abiertos y equipos (una pestaña cada vez). */
export default async function VmAdminPage({ searchParams }: PageProps<"/juego/admin">) {
  const admin = await requireUser();
  if (admin.role !== "admin") redirect("/juego");
  await vmTick();
  const sp = await searchParams;
  const counts = new Map((await db.prepare("SELECT status, COUNT(*) AS n FROM game_questions GROUP BY status").all() as { status: string; n: number }[]).map((r) => [r.status, Number(r.n)]));
  const n = { pendiente: counts.get("pendiente") ?? 0, aprobada: counts.get("aprobada") ?? 0, rechazada: counts.get("rechazada") ?? 0 };
  // Se abre en lo que pide algo: las preguntas por revisar; si no hay, la hoja del directo
  const tab: Tab = TABS.some((t) => t.id === sp.tab) ? (sp.tab as Tab) : n.pendiente ? "preguntas" : "directo";
  const estado = ESTADOS.some((e) => e.id === sp.estado) ? String(sp.estado) : n.pendiente ? "pendiente" : "aprobada";
  const page = Math.max(1, Number(sp.p) || 1);
  const [items, view, sheet, open, members] = await Promise.all([
    tab === "preguntas"
      ? (db
          .prepare(
            `SELECT q.id, q.question, q.options, q.correct, q.explanation, q.status, l.title AS lesson, c.title AS course
         FROM game_questions q JOIN lessons l ON l.id = q.lesson_id JOIN courses c ON c.id = l.course_id
         WHERE q.status = ? ORDER BY c.position, l.position, q.id LIMIT ? OFFSET ?`,
          )
          .all(estado, PER, (page - 1) * PER) as Promise<{ id: string; question: string; options: string; correct: number; explanation: string; status: string; lesson: string; course: string }[]>)
      : Promise.resolve([]),
    mapView(null),
    mondaySheet(),
    db
      .prepare(
        `SELECT a.id, a.country, a.deadline, a.team, a.defender_team, u.name AS attacker, d.name AS defender FROM vm_attacks a
       LEFT JOIN users u ON u.id = a.user_id LEFT JOIN users d ON d.id = a.defender_id WHERE a.status = 'esperando' ORDER BY a.deadline`,
      )
      .all() as Promise<{ id: string; country: string; deadline: string | null; team: string; defender_team: string; attacker: string | null; defender: string | null }[]>,
    Promise.all(TEAM_IDS.map(async (t) => ({ team: t, list: await teamMembers(t) }))),
  ]);
  const conts = await continentControl(view.countries);
  const players = members.reduce((s, m) => s + m.list.length, 0);
  const lead = [...view.teams].sort((a, b) => b.countries - a.countries)[0];
  const now = serverTime();
  const sheetTo = new Date(Date.parse(sheet.to) - 864e5).toISOString();
  const sheetLabel = `del ${Number(sheet.from.slice(8))}/${Number(sheet.from.slice(5, 7))} al ${Number(sheetTo.slice(8, 10))}/${Number(sheetTo.slice(5, 7))}`;
  const retos = open.map((o) => ({ ...o, hours: o.deadline ? Math.max(0, Math.round((Date.parse(o.deadline.replace(" ", "T") + "Z") - now) / 36e5)) : null }));
  const badge: Partial<Record<Tab, number>> = { preguntas: n.pendiente || undefined, retos: retos.length || undefined };

  return (
    <div className="game-light-zone mx-auto max-w-[1080px] space-y-6 pb-10" style={{ color: INK }}>
      {/* Toda la página en claro, como «Cómo se juega» (globals.css: «Juego en claro, tono azul») */}
      <i data-game-claro="azul" hidden />
        <header className={`${card} relative overflow-hidden sm:p-7`}>
          <div className="flex items-center gap-4">
            <Bola name="b-jugar" size={76} className="shrink-0" />
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[14px] font-semibold" style={{ background: BG, color: INK2 }}>
                <span aria-hidden>🔒</span> Solo lo ves tú
              </p>
              <h1 className="mt-1.5 text-[32px] font-extrabold leading-none tracking-[-0.03em] sm:text-[44px]">Panel del juego</h1>
              {lead && lead.countries > 0 && (
                <p className="mt-1.5 text-[16px]" style={{ color: INK2 }}>
                  Va primero el {TEAMS[lead.id].name}
                </p>
              )}
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2 sm:max-w-[600px]">
            {[
              { n: players, l: "jugadores" },
              { n: retos.length, l: "retos abiertos" },
              { n: n.aprobada, l: "preguntas aprobadas" },
            ].map((s) => (
              <div key={s.l} className="rounded-[18px] px-3 py-3" style={{ background: BG }}>
                <p className="text-[28px] font-extrabold leading-none tabular-nums">{s.n}</p>
                <p className="mt-1 text-[15px] leading-tight" style={{ color: INK2 }}>
                  {s.l}
                </p>
              </div>
            ))}
          </div>
        </header>

        <Todo pending={n.pendiente} approved={n.aprobada} />

        {/* Pestañas: la elegida en negro con ✓ (no solo por el color). En el móvil, en dos filas: se ven todas sin deslizar */}
        <nav aria-label="Partes del panel" className="sticky top-2 z-10 flex flex-wrap gap-1.5 rounded-[28px] bg-white p-1.5 shadow-[0_8px_24px_-16px_rgba(20,40,90,.4)] ring-1 ring-black/[.06] sm:rounded-full">
          {TABS.map((t) => {
            const on = t.id === tab;
            const b = badge[t.id];
            return (
              <Link
                key={t.id}
                href={url({ tab: t.id })}
                aria-current={on ? "page" : undefined}
                className={`flex shrink-0 items-center gap-1.5 rounded-full py-1.5 pl-1.5 pr-4 text-[16px] font-semibold ${on ? "text-white" : "hover:bg-[#eef4fb]"}`}
                style={on ? { background: INK } : { color: INK2 }}
              >
                <Bola name={t.icon} size={30} />
                {on && <span aria-hidden>✓</span>}
                {t.name}
                {b !== undefined && (
                  <span className={`grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[14px] font-bold ${on ? "bg-white text-[#14161f]" : "text-white"}`} style={on ? undefined : { background: INK }}>
                    {b}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <section className="space-y-4">
          {tab === "preguntas" && (
            <>
              <Head icon="cursos" title="Preguntas" sub="Solo salen en el juego las aprobadas" />
              <div className="grid grid-cols-3 gap-1 rounded-[22px] bg-white p-1 ring-1 ring-black/[.06] sm:inline-grid">
                {ESTADOS.map((s) => {
                  const on = s.id === estado;
                  return (
                    <Link
                      key={s.id}
                      href={url({ tab: "preguntas", estado: s.id })}
                      aria-current={on ? "true" : undefined}
                      className={`flex flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-[18px] px-2 py-2 text-[16px] font-semibold sm:flex-row sm:gap-2 sm:px-4 ${on ? "text-white" : "hover:bg-[#eef4fb]"}`}
                      style={on ? { background: INK } : { color: INK2 }}
                    >
                      <span>
                        {on && <span aria-hidden>✓ </span>}
                        {s.name}
                      </span>
                      <span className={`rounded-full px-2 text-[14px] tabular-nums ${on ? "bg-white/20" : "bg-[#eef4fb]"}`}>{n[s.id]}</span>
                    </Link>
                  );
                })}
              </div>
              {items.length ? (
                <VmAdminQuestions items={items.map((q) => ({ ...q, options: JSON.parse(q.options) as string[] }))} />
              ) : (
                <p className={`${card} flex items-center gap-3 text-[16px]`} style={{ color: INK2 }}>
                  <Bola name="o-trofeo" size={36} /> {estado === "pendiente" ? "No hay preguntas por revisar. ¡Todo al día!" : "No hay ninguna aquí."}
                </p>
              )}
              {n[estado as keyof typeof n] > PER && (
                <div className="flex items-center justify-center gap-3 pt-2 text-[16px]">
                  {page > 1 && (
                    <Link href={url({ tab: "preguntas", estado, p: page - 1 })} className="rounded-full bg-white px-4 py-2.5 font-semibold ring-1 ring-black/10">
                      ← Anterior
                    </Link>
                  )}
                  <span style={{ color: INK2 }}>
                    Página {page} de {Math.ceil(n[estado as keyof typeof n] / PER)}
                  </span>
                  {page * PER < n[estado as keyof typeof n] && (
                    <Link href={url({ tab: "preguntas", estado, p: page + 1 })} className="rounded-full bg-white px-4 py-2.5 font-semibold ring-1 ring-black/10">
                      Siguiente →
                    </Link>
                  )}
                </div>
              )}
            </>
          )}

          {tab === "directo" && (
            <>
              <Head icon="calendario" title="Para el directo del lunes" sub={`La semana pasada (${sheetLabel})`} />
              <Sheet sheet={sheet} />
            </>
          )}

          {tab === "mapa" && (
            <>
              <Head icon="b-mapa" title="El mapa ahora" />
              <MapBlock teams={view.teams} free={view.countries.filter((c) => !c.owner).length} conts={conts} />
            </>
          )}

          {tab === "retos" && (
            <>
              <Head icon="batalla" title="Retos abiertos" sub={retos.length ? `${retos.length} esperando defensa` : undefined} />
              <Retos retos={retos} />
            </>
          )}

          {tab === "equipos" && (
            <>
              <Head icon="b-equipo" title="Equipos" sub="Para cambiar a alguien, elige su equipo nuevo" />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {members.map(({ team, list }) => (
                  <div key={team} className="overflow-hidden rounded-[24px] bg-white ring-1 ring-black/[.06]">
                    <div className="flex items-center justify-between px-4 pb-3 pt-4" style={{ boxShadow: `inset 0 5px 0 ${TEAMS[team].color}`, background: BG }}>
                      <TeamTag team={team} big />
                      <span className="text-[15px] font-semibold" style={{ color: INK2 }}>
                        {list.length === 1 ? "1 persona" : `${list.length} personas`}
                      </span>
                    </div>
                    <ul className="max-h-[420px] space-y-0.5 overflow-y-auto p-2">
                      {list.map((u) => (
                        <li key={u.id} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-[#eef4fb]">
                          <Avatar user={u} size={32} />
                          <span className="min-w-0 flex-1 truncate text-[16px]">{u.name}</span>
                          <VmAdminMove userId={u.id} team={team} />
                        </li>
                      ))}
                      {!list.length && (
                        <li className="px-2 py-1.5 text-[16px]" style={{ color: INK2 }}>
                          Nadie todavía
                        </li>
                      )}
                    </ul>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        <div className="flex justify-center pt-4">
          <Link href="/juego/admin/animaciones" className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[16px] font-semibold ring-1 ring-black/10 hover:bg-white/70">
            <Bola name="o-cofre" size={24} /> Probar animaciones
          </Link>
        </div>
    </div>
  );
}

/** El equipo siempre con su nombre escrito (no solo el color: Pau es daltónico). */
function TeamTag({ team, big = false }: { team: string; big?: boolean }) {
  const t = TEAMS[team as TeamId];
  if (!t) return <span>{team}</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 font-bold ${big ? "text-[17px]" : "text-[16px]"}`}>
      <span aria-hidden className={`${big ? "h-4 w-4" : "h-3.5 w-3.5"} shrink-0 rounded-full ring-2 ring-black/15`} style={{ background: t.color }} />
      {t.name}
    </span>
  );
}

function Head({ icon, title, sub }: { icon: BolaName; title: string; sub?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <Bola name={icon} size={46} />
      <div className="min-w-0">
        <h2 className="text-[24px] font-extrabold leading-tight tracking-[-0.01em]">{title}</h2>
        {sub && (
          <p className="text-[16px]" style={{ color: INK2 }}>
            {sub}
          </p>
        )}
      </div>
    </div>
  );
}

/** Lo que pide algo a Pau, primero: tarjeta oscura que salta a la vista sobre el fondo claro. */
function Todo({ pending, approved }: { pending: number; approved: number }) {
  const list: { icon: BolaName; title: string; sub: string; href: string; cta: string }[] = [];
  if (pending)
    list.push({
      icon: "o-sobre",
      title: pending === 1 ? "1 pregunta por revisar" : `${pending} preguntas por revisar`,
      sub: "Solo salen en el juego las que apruebas",
      href: url({ tab: "preguntas", estado: "pendiente" }),
      cta: "Revisar",
    });
  // El juego se abre con QUESTIONS aprobadas (approvedCount() >= QUESTIONS en la portada del juego)
  if (approved < QUESTIONS)
    list.push({
      icon: "bloqueado",
      title: `Faltan ${QUESTIONS - approved} preguntas para abrir el juego`,
      sub: `Se abre con ${QUESTIONS} aprobadas`,
      href: url({ tab: "preguntas", estado: "pendiente" }),
      cta: "Ver",
    });
  if (!list.length)
    return (
      <div className={`${card} flex items-center gap-3 py-4`}>
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[20px] font-bold text-white" style={{ background: INK }}>
          ✓
        </span>
        <p className="text-[17px]">
          <b>Todo al día.</b> <span style={{ color: INK2 }}>No hay nada que tengas que revisar.</span>
        </p>
      </div>
    );
  return (
    <div className="space-y-2">
      {list.map((t) => (
        <Link key={t.title} href={t.href} className="flex items-center gap-3 rounded-[24px] p-3 pr-4 text-white transition hover:opacity-95" style={{ background: INK }}>
          <Bola name={t.icon} size={52} />
          <span className="min-w-0 flex-1">
            <span className="block text-[18px] font-bold leading-tight">{t.title}</span>
            <span className="block text-[16px] text-white/75">{t.sub}</span>
          </span>
          <span className="shrink-0 rounded-full bg-white px-4 py-2.5 text-[16px] font-bold" style={{ color: INK }}>
            {t.cta}
          </span>
        </Link>
      ))}
    </div>
  );
}

/** La hoja del directo: equipos, los que más ganaron y quien más regaló. */
function Sheet({ sheet }: { sheet: Awaited<ReturnType<typeof mondaySheet>> }) {
  const max = Math.max(1, ...sheet.teams.map((t) => t.conquered));
  const label = "text-[14px] font-bold uppercase tracking-[.14em]";
  return (
    <div className="grid gap-3 md:grid-cols-[1.3fr_1fr_1fr]">
      <div className={card}>
        <p className={label} style={{ color: INK2 }}>
          Países ganados
        </p>
        <ol className="mt-3 space-y-3">
          {sheet.teams.map((t, i) => (
            <li key={t.team}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <span className="w-5 text-[16px] font-bold tabular-nums" style={{ color: INK2 }}>
                    {i + 1}.
                  </span>
                  <TeamTag team={t.team} big />
                </span>
                <span className="text-[20px] font-extrabold tabular-nums">{t.conquered}</span>
              </div>
              <span className="ml-7 mt-1.5 block h-2.5 overflow-hidden rounded-full" style={{ background: BG }}>
                <span className="block h-full rounded-full" style={{ width: `${(t.conquered / max) * 100}%`, background: TEAMS[t.team].color }} />
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className={card}>
        <p className={`flex items-center gap-2 ${label}`} style={{ color: INK2 }}>
          <Bola name="o-trofeo" size={24} /> Más victorias
        </p>
        <ol className="mt-3 space-y-2.5">
          {sheet.top.map((t, i) => (
            <li key={i} className="flex items-center gap-3">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[16px] font-bold ${i === 0 ? "text-white" : ""}`} style={{ background: i === 0 ? INK : BG }}>
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{t.name}</span>
              <span className="text-[17px] font-extrabold tabular-nums">{t.n}</span>
            </li>
          ))}
          {!sheet.top.length && (
            <li className="text-[16px]" style={{ color: INK2 }}>
              Nadie todavía
            </li>
          )}
        </ol>
      </div>
      <div className={card}>
        <p className={`flex items-center gap-2 ${label}`} style={{ color: INK2 }}>
          <Bola name="o-sobre" size={24} /> Quien más ha regalado
        </p>
        {sheet.gifter ? (
          <p className="mt-3">
            <span className="block text-[24px] font-extrabold leading-tight">{sheet.gifter.name}</span>
            <span className="text-[16px]" style={{ color: INK2 }}>
              {sheet.gifter.n === 1 ? "1 regalo" : `${sheet.gifter.n} regalos`}
            </span>
          </p>
        ) : (
          <p className="mt-3 text-[16px]" style={{ color: INK2 }}>
            Nadie todavía
          </p>
        )}
      </div>
    </div>
  );
}

function MapBlock({ teams, free, conts }: { teams: { id: TeamId; countries: number }[]; free: number; conts: Awaited<ReturnType<typeof continentControl>> }) {
  const all = teams.reduce((s, t) => s + t.countries, 0) + free;
  const sorted = [...teams].sort((a, b) => b.countries - a.countries);
  return (
    <div className="space-y-3">
      <div className={card}>
        {/* El reparto del mundo en una barra; debajo, cada trozo con su nombre */}
        <div className="flex h-4 gap-1 overflow-hidden rounded-full" style={{ background: BG }}>
          {sorted
            .filter((t) => t.countries > 0)
            .map((t) => (
              <span key={t.id} className="h-full min-w-2 rounded-full" style={{ width: `${(t.countries / Math.max(1, all)) * 100}%`, background: TEAMS[t.id].color }} />
            ))}
        </div>
        <p className="mt-2 text-[15px]" style={{ color: INK2 }}>
          {all - free} de {all} países tienen dueño
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {sorted.map((t) => (
            <div key={t.id}>
              <TeamTag team={t.id} />
              <p className="text-[28px] font-extrabold leading-tight tabular-nums">{t.countries}</p>
              <p className="text-[15px]" style={{ color: INK2 }}>
                {t.countries === 1 ? "país" : "países"}
              </p>
            </div>
          ))}
          <div>
            <span className="inline-flex items-center gap-1.5 text-[16px] font-bold" style={{ color: INK2 }}>
              <span aria-hidden className="h-3.5 w-3.5 rounded-full bg-white ring-2 ring-black/25" />
              Libres
            </span>
            <p className="text-[28px] font-extrabold leading-tight tabular-nums">{free}</p>
            <p className="text-[15px]" style={{ color: INK2 }}>
              sin dueño
            </p>
          </div>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {conts.map((c) => (
          <li key={c.id} className={`rounded-[18px] bg-white p-3.5 ${c.team ? "ring-2 ring-[#14161f]" : "ring-1 ring-black/[.06]"}`}>
            <p className="text-[17px] font-bold">{CONTINENTS[c.id as ContinentId].name}</p>
            {c.team ? (
              <p className="mt-1 text-[16px]">
                <TeamTag team={c.team} /> <span style={{ color: INK2 }}>lo controla</span>
              </p>
            ) : (
              <p className="mt-1 text-[16px]" style={{ color: INK2 }}>
                Nadie aún · se gana con {c.need} países
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Retos({ retos }: { retos: { id: string; country: string; team: string; defender_team: string; attacker: string | null; defender: string | null; hours: number | null }[] }) {
  if (!retos.length)
    return (
      <p className={`${card} flex items-center gap-3 text-[16px]`} style={{ color: INK2 }}>
        <Bola name="o-escudo" size={36} /> Ningún reto abierto ahora mismo.
      </p>
    );
  return (
    <ul className="space-y-2">
      {retos.map((o) => (
        <li key={o.id}>
          <Link href={`/juego/ataque/${o.id}`} className="flex items-center gap-3 rounded-[20px] bg-white p-3.5 ring-1 ring-black/[.06] transition hover:ring-black/20">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-[28px]" style={{ background: BG }}>
              {flag(o.country)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[17px] font-bold">{countryName(o.country)}</span>
              <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[16px]" style={{ color: INK2 }}>
                <span className="inline-flex items-center gap-1">
                  <Bola name="o-ataque" size={20} /> {o.attacker ?? "?"} · <TeamTag team={o.team} />
                </span>
                <span className="inline-flex items-center gap-1">
                  <Bola name="o-escudo" size={20} /> {o.defender ?? "?"} · <TeamTag team={o.defender_team} />
                </span>
              </span>
            </span>
            <span className="shrink-0 rounded-full px-3 py-1.5 text-[16px] font-bold tabular-nums" style={{ background: BG }}>
              {o.hours === null ? "—" : `${o.hours} h`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
