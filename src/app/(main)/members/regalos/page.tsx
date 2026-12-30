import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { BETA, BIGS, CALL, CALL_ON, CALLS, dayOf, DEAL, DEAL_TO, usd, GAMES, GUIDE, OPEN, OWN, OWN_TO, PASS, PRO, PROS, SKILL, VIDEOS } from "@/lib/ruleta/prizes";
import Lista, { type Won } from "./Lista";

export const metadata = { title: "Árbol de regalos" };

type Row = { id: string; grupo: string; name: string; email: string; slot: number; cuento: number | null; codigo: string | null; validado: string | null; title: string | null };

const BIG_NAME: Record<number, string> = { [PASS]: "7 días gratis en la escuela", [DEAL]: `La escuela por ${usd(DEAL_TO)} al mes`, [OWN]: `La escuela por ${usd(OWN_TO)} al mes`, [CALL]: "Llamada de 10 minutos contigo", [BETA]: "Beta tester de la nueva escuela", [PRO]: "Una semana gratis de Claude Pro" };
const nameOf = (n: number, title: string | null) => BIG_NAME[n] ?? (n >= GUIDE ? `Guía: ${title ?? "—"}` : n === GAMES ? "Los juegos: Juega con tu pareja" : n === SKILL ? "La habilidad de edición de vídeos" : n > 1000 ? `Vídeo: ${VIDEOS.find((v) => v.num === n)?.title ?? "—"}` : `Cuento: ${title ?? "—"}`);

/** Solo Pau: quién ha abierto regalos en arboldenavidad.paumartifelip.com y qué le ha tocado, con el número de cada premio gordo para validarlo. */
export default async function RuletaListPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  const [rows, count] = await Promise.all([
    db.prepare(`SELECT g.id, g.grupo, g.name, g.email, g.slot, g.cuento, g.codigo, g.validado, c.title FROM ruleta_giros g LEFT JOIN ruleta_cuentos c ON c.num = g.cuento ORDER BY (COALESCE(g.cuento, 0) IN (${BIGS.join()})) DESC, g.at DESC LIMIT 3000`).all() as Promise<Row[]>,
    db.prepare("SELECT COUNT(*) AS n, COUNT(DISTINCT email) AS e, COALESCE(SUM(CASE WHEN cuento = ? THEN 1 ELSE 0 END), 0) AS p, COALESCE(SUM(CASE WHEN cuento = ? THEN 1 ELSE 0 END), 0) AS d, COALESCE(SUM(CASE WHEN cuento = ? THEN 1 ELSE 0 END), 0) AS c, COALESCE(SUM(CASE WHEN cuento = ? THEN 1 ELSE 0 END), 0) AS t, COALESCE(SUM(CASE WHEN cuento = ? THEN 1 ELSE 0 END), 0) AS k FROM ruleta_giros").get(PASS, DEAL, CALL, BETA, PRO) as Promise<{ n: number; e: number; p: number; d: number; c: number; t: number; k: number }>,
  ]);
  const list: Won[] = rows.map((r) => ({ id: r.id, name: r.name, email: r.email, skool: r.grupo === "skool", day: dayOf(r.slot), prize: nameOf(r.cuento ?? 0, r.title), big: BIGS.includes(r.cuento ?? 0), code: r.codigo, ok: !!r.validado }));
  const totals: [string, string][] = [
    [String(count.e), "personas"],
    [String(count.n), "regalos abiertos"],
    [CALL_ON ? `${count.c} de ${CALLS.skool + CALLS.nuevo}` : String(count.c), "llamadas"],
    [String(count.p), "pases de 7 días"],
    [String(count.d), `escuela a ${usd(DEAL_TO)}`],
    [String(count.t), "beta testers"],
    [`${count.k} de ${PROS}`, "semanas de Claude Pro"],
  ];
  return (
    <div className="mx-auto max-w-[760px]">
      <Link href="/members" className="inline-flex min-h-12 items-center gap-1 text-[16px] font-semibold text-mute hover:text-ink">
        ‹ Miembros
      </Link>
      <h1 className="mb-1 mt-1 text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-[#14161f] sm:text-[36px]">Qué le ha tocado a quién</h1>
      <p className="mb-4 text-[16px] text-mute">{OPEN ? "El árbol está abierto." : "El árbol está cerrado: pone «Abre muy pronto»."} Esta página solo la ves tú.</p>
      <dl className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {totals.map(([n, what]) => (
          <div key={what} className="flex flex-col-reverse rounded-[20px] bg-white px-4 py-3">
            <dt className="text-[16px] text-mute">{what}</dt>
            <dd className="text-[24px] font-extrabold leading-tight">{n}</dd>
          </div>
        ))}
      </dl>
      <Lista list={list} />
    </div>
  );
}
