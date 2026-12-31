import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { evento } from "@/lib/eventos/datos";
import Panel, { type Apuntado, type Problema } from "./Panel";

export const metadata: Metadata = { title: "Mi clase", robots: { index: false, follow: false } };

/** Solo Pau: quién se ha apuntado en eventos.paumartifelip.com y qué problemas cuentan. eventos…/problemas trae aquí, donde ya tiene la sesión abierta. */
export default async function ProblemasPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  const e = await evento();
  // Sin clase abierta, se enseña la última que tuvo gente
  const last = e ? null : ((await db.prepare("SELECT evento FROM evento_apuntados ORDER BY at DESC LIMIT 1").get()) as { evento: string } | undefined);
  const id = e?.id ?? last?.evento ?? "";
  const [people, problems, taps, clock] = await Promise.all([
    db.prepare("SELECT a.id, a.name, a.zone, a.at, EXISTS (SELECT 1 FROM evento_problemas p WHERE p.evento = a.evento AND p.device = a.device) AS told, (a.at::timestamp > (now() AT TIME ZONE 'UTC') - interval '1 minute') AS fresh FROM evento_apuntados a WHERE a.evento = ? ORDER BY a.at DESC LIMIT 5000").all(id) as Promise<Apuntado[]>,
    db.prepare("SELECT id, name, problem, done, at, (SELECT a.zone FROM evento_apuntados a WHERE a.evento = evento_problemas.evento AND a.device = evento_problemas.device LIMIT 1) AS zone, (at::timestamp > (now() AT TIME ZONE 'UTC') - interval '1 minute') AS fresh FROM evento_problemas WHERE evento = ? ORDER BY done, at DESC LIMIT 2000").all(id) as Promise<Problema[]>,
    db.prepare("SELECT COALESCE(SUM(value::int), 0) AS n FROM app_meta WHERE key IN (?, ?)").get(`eventos_${id}_calendario`, `eventos_${id}_google`) as Promise<{ n: number }>,
    db.prepare("SELECT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') AS now").get() as Promise<{ now: string }>,
  ]);
  return (
    <main className="mx-auto min-h-dvh max-w-[820px] px-4 pb-16 pt-8 text-[#14161f]">
      <h1 className="text-[34px] font-extrabold leading-[1.1] sm:text-[44px]">Mi clase</h1>
      <p className="mt-2 text-[18px] text-[#5b6070]">{e?.title ?? "La última clase"}</p>
      <Panel people={people} problems={problems} taps={taps.n} now={clock.now} />
    </main>
  );
}
