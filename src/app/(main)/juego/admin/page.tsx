import Link from "next/link";
import { redirect } from "next/navigation";
import VmAdminMove from "@/components/vm/VmAdminMove";
import VmAdminQuestions from "@/components/vm/VmAdminQuestions";
import VmNav from "@/components/vm/VmNav";
import { requireUser } from "@/lib/auth";
import { balanceOf } from "@/lib/coins";
import { db } from "@/lib/db";
import { continentControl, countryName, mapView, mondaySheet, teamMembers, vmTick } from "@/lib/vm";
import { TEAMS, TEAM_IDS } from "@/lib/vm-rules";
import { CONTINENTS, type ContinentId } from "@/lib/world-rules";

export const metadata = { title: "Panel del juego" };

const PER = 30;

/** Panel del juego para administradores: preguntas, equipos, retos abiertos y la hoja del lunes. */
export default async function VmAdminPage({ searchParams }: PageProps<"/juego/admin">) {
  const admin = await requireUser();
  if (admin.role !== "admin") redirect("/juego");
  vmTick();
  const sp = await searchParams;
  const estado = ["pendiente", "aprobada", "rechazada"].includes(String(sp.estado)) ? String(sp.estado) : "pendiente";
  const page = Math.max(1, Number(sp.p) || 1);
  const counts = new Map((db.prepare("SELECT status, COUNT(*) AS n FROM game_questions GROUP BY status").all() as { status: string; n: number }[]).map((r) => [r.status, r.n]));
  const items = (
    db
      .prepare(
        `SELECT q.id, q.question, q.options, q.correct, q.explanation, q.status, l.title AS lesson, c.title AS course
         FROM game_questions q JOIN lessons l ON l.id = q.lesson_id JOIN courses c ON c.id = l.course_id
         WHERE q.status = ? ORDER BY c.position, l.position, q.rowid LIMIT ? OFFSET ?`,
      )
      .all(estado, PER, (page - 1) * PER) as { id: string; question: string; options: string; correct: number; explanation: string; status: string; lesson: string; course: string }[]
  ).map((q) => ({ ...q, options: JSON.parse(q.options) as string[] }));
  const total = counts.get(estado) ?? 0;
  const view = mapView(null);
  const conts = continentControl(view.countries);
  const sheet = mondaySheet();
  const open = db
    .prepare(
      `SELECT a.id, a.country, a.deadline, a.team, a.defender_team, u.name AS attacker, d.name AS defender FROM vm_attacks a
       LEFT JOIN users u ON u.id = a.user_id LEFT JOIN users d ON d.id = a.defender_id WHERE a.status = 'esperando' ORDER BY a.deadline`,
    )
    .all() as { id: string; country: string; deadline: string; team: string; defender_team: string; attacker: string | null; defender: string | null }[];

  return (
    <div className="space-y-12">
      <VmNav current="admin" team={null} coins={balanceOf(admin.id)} shop cards />
      <div>
        <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45">Administración</p>
        <h1 className="mt-2 text-[44px] font-semibold tracking-[-0.04em]">Panel del juego</h1>
      </div>

      <section>
        <h2 className="text-[22px] font-semibold">Hoja para el directo</h2>
        <p className="text-[14px] text-white/50">
          Lo que pasó la semana pasada (del {sheet.from.slice(8)}/{sheet.from.slice(5, 7)} al {new Date(Date.parse(sheet.to) - 864e5).toISOString().slice(8, 10)}/{new Date(Date.parse(sheet.to) - 864e5).toISOString().slice(5, 7)})
        </p>
        <div className="mt-4 grid gap-6 sm:grid-cols-3">
          <ol className="space-y-1 text-[15px]">
            {sheet.teams.map((t) => (
              <li key={t.team}>
                {TEAMS[t.team].emoji} {TEAMS[t.team].name}: {t.conquered} {t.conquered === 1 ? "país ganado" : "países ganados"}
              </li>
            ))}
          </ol>
          <ol className="space-y-1 text-[15px]">
            <li className="text-white/50">Más victorias</li>
            {sheet.top.map((t, i) => (
              <li key={i}>
                {i + 1}. {t.name} · {t.n}
              </li>
            ))}
            {!sheet.top.length && <li className="text-white/40">Nadie todavía</li>}
          </ol>
          <p className="text-[15px]">
            <span className="block text-white/50">Quién ha regalado más</span>
            {sheet.gifter ? `${sheet.gifter.name} · ${sheet.gifter.n}` : "Nadie todavía"}
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-[22px] font-semibold">Mapa</h2>
        <div className="mt-3 flex flex-wrap gap-3 text-[15px]">
          {view.teams.map((t) => (
            <span key={t.id} className="rounded-full bg-white/[.06] px-4 py-2 ring-1 ring-white/10">
              {TEAMS[t.id].emoji} {t.countries} {t.countries === 1 ? "país" : "países"}
            </span>
          ))}
        </div>
        <ul className="mt-3 grid gap-1 text-[14px] text-white/70 sm:grid-cols-3">
          {conts.map((c) => (
            <li key={c.id}>
              {CONTINENTS[c.id as ContinentId].name}: {c.team ? `${TEAMS[c.team].emoji} lo controla` : `nadie (hacen falta ${c.need})`}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-[22px] font-semibold">Retos abiertos · {open.length}</h2>
        <ul className="mt-3 space-y-1 text-[14px] text-white/75">
          {open.map((o) => (
            <li key={o.id}>
              <Link href={`/juego/ataque/${o.id}`} className="hover:underline">
                {o.attacker ?? "?"} ({o.team}) ataca {countryName(o.country)} · defiende {o.defender ?? "?"} ({o.defender_team}) · hasta {o.deadline}
              </Link>
            </li>
          ))}
          {!open.length && <li className="text-white/40">Ninguno</li>}
        </ul>
      </section>

      <section>
        <h2 className="text-[22px] font-semibold">Equipos</h2>
        <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {TEAM_IDS.map((t) => {
            const m = teamMembers(t);
            return (
              <div key={t}>
                <p className="font-semibold" style={{ color: TEAMS[t].color }}>
                  {TEAMS[t].name} · {m.length}
                </p>
                <ul className="mt-2 space-y-1.5 text-[14px]">
                  {m.map((u) => (
                    <li key={u.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{u.name}</span>
                      <VmAdminMove userId={u.id} team={t} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-[22px] font-semibold">Preguntas</h2>
        <p className="mt-1 text-[14px] text-white/55">Para abrir el juego hacen falta al menos 300 aprobadas. Solo salen en el juego las aprobadas.</p>
        <div className="mt-4 flex gap-2">
          {(["pendiente", "aprobada", "rechazada"] as const).map((s) => (
            <Link
              key={s}
              href={`/juego/admin?estado=${s}`}
              className={`rounded-full px-4 py-2 text-[14px] ${s === estado ? "vm-white" : "bg-white/10 text-white/80"}`}
            >
              {s[0].toUpperCase() + s.slice(1)}s · {counts.get(s) ?? 0}
            </Link>
          ))}
        </div>
        <div className="mt-5">
          <VmAdminQuestions items={items} />
        </div>
        {total > PER && (
          <div className="mt-6 flex items-center gap-3 text-[14px]">
            {page > 1 && (
              <Link href={`/juego/admin?estado=${estado}&p=${page - 1}`} className="rounded-full bg-white/10 px-4 py-2">
                ← Anterior
              </Link>
            )}
            <span className="text-white/50">
              Página {page} de {Math.ceil(total / PER)}
            </span>
            {page * PER < total && (
              <Link href={`/juego/admin?estado=${estado}&p=${page + 1}`} className="rounded-full bg-white/10 px-4 py-2">
                Siguiente →
              </Link>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
