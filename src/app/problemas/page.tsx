import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { evento } from "@/lib/eventos/datos";
import Panel, { type Apuntado, type Problema } from "./Panel";

export const metadata: Metadata = { title: "Mi clase", robots: { index: false, follow: false } };

/** Solo Pau: quién se ha apuntado en eventos.paumartifelip.com y qué problemas cuentan. eventos…/problemas trae aquí, donde ya tiene la sesión abierta. */
export default async function ProblemasPage({ searchParams }: { searchParams: Promise<{ clase?: string }> }) {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  const e = await evento();
  // Todas las clases que han tenido gente, la última primero. Sin clase abierta ni elegida (?clase=), se enseña la última
  const old = ((await db.prepare("SELECT evento FROM evento_apuntados GROUP BY evento ORDER BY MAX(at) DESC LIMIT 12").all()) as { evento: string }[]).map((r) => r.evento);
  const ids = e && !old.includes(e.id) ? [e.id, ...old] : old;
  const { clase } = await searchParams;
  const id = clase && ids.includes(clase) ? clase : (e?.id ?? ids[0] ?? "");
  const day = (x: string) => { const t = Date.parse(`${x.slice(0, 10)}T12:00:00Z`); return Number.isNaN(t) ? x : new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "UTC" }).format(t); };
  const [people, problems, taps, clock, mails, fail] = await Promise.all([
    db.prepare("SELECT a.id, a.name, a.zone, a.at, EXISTS (SELECT 1 FROM evento_problemas p WHERE p.evento = a.evento AND p.device = a.device) AS told, (a.at::timestamp > (now() AT TIME ZONE 'UTC') - interval '1 minute') AS fresh FROM evento_apuntados a WHERE a.evento = ? ORDER BY a.at DESC LIMIT 5000").all(id) as Promise<Apuntado[]>,
    db.prepare("SELECT id, name, problem, done, at, (SELECT a.zone FROM evento_apuntados a WHERE a.evento = evento_problemas.evento AND a.device = evento_problemas.device LIMIT 1) AS zone, (at::timestamp > (now() AT TIME ZONE 'UTC') - interval '1 minute') AS fresh FROM evento_problemas WHERE evento = ? ORDER BY done, at DESC LIMIT 2000").all(id) as Promise<Problema[]>,
    db.prepare("SELECT COALESCE(SUM(value::int), 0) AS n FROM app_meta WHERE key IN (?, ?)").get(`eventos_${id}_calendario`, `eventos_${id}_google`) as Promise<{ n: number }>,
    db.prepare("SELECT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') AS now").get() as Promise<{ now: string }>,
    db.prepare("SELECT (SELECT COUNT(DISTINCT lower(email)) FROM evento_apuntados WHERE evento = ? AND email IS NOT NULL AND avisos = 1) AS gente, (SELECT COUNT(*) FROM evento_avisos WHERE evento = ?) AS enviados").get(id, id) as Promise<{ gente: number; enviados: number }>,
    db.prepare("SELECT value FROM app_meta WHERE key = ?").get(`eventos_${id}_fallo`) as Promise<{ value: string } | undefined>,
  ]);
  return (
    <main className="mx-auto min-h-dvh max-w-[820px] px-4 pb-16 pt-8 text-[#14161f]">
      <h1 className="text-[34px] font-extrabold leading-[1.1] sm:text-[44px]">Mi clase</h1>
      <p className="mt-2 text-[18px] text-[#5b6070]">{e?.id === id ? e.title : `La clase del ${day(id)}`}</p>
      {ids.length > 1 && (
        <nav aria-label="Qué clase quieres ver" className="mt-4 flex flex-wrap gap-2">
          {ids.map((x) => <Link key={x} href={`/problemas?clase=${encodeURIComponent(x)}`} aria-current={x === id ? "page" : undefined} className={`inline-flex min-h-12 items-center rounded-full px-5 text-[17px] font-bold ${x === id ? "bg-[#14161f] text-white" : "bg-white"}`}>{day(x)}</Link>)}
        </nav>
      )}
      <Panel key={id} mails={mails} fail={fail?.value ?? ""} people={people} problems={problems} taps={taps.n} now={clock.now} />
    </main>
  );
}
