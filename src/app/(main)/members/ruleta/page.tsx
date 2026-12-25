import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { BETA, BIGS, BONUS, CALL, CALLS, dayOf, DEAL, DEAL_TO, usd, GUIDE, OPEN, PASS, PASSES, VIDEOS } from "@/lib/ruleta/prizes";

export const metadata = { title: "Árbol de regalos" };

type Row = { id: string; grupo: string; name: string; email: string; slot: number; bono: number; cuento: number | null; at: string; title: string | null };

/** Solo Pau: quién ha abierto regalos en ruleta.paumartifelip.com y qué le ha tocado. Los bonos, arriba. */
export default async function RuletaListPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  const [rows, count] = await Promise.all([
    db.prepare(`SELECT g.id, g.grupo, g.name, g.email, g.slot, g.bono, g.cuento, g.at, c.title FROM ruleta_giros g LEFT JOIN ruleta_cuentos c ON c.num = g.cuento ORDER BY g.bono DESC, (g.cuento IN (${BIGS.join()})) DESC, g.at DESC LIMIT 1000`).all() as Promise<Row[]>,
    db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(bono), 0) AS b, COALESCE(SUM(CASE WHEN grupo = 'skool' THEN 1 ELSE 0 END), 0) AS s, COALESCE(SUM(CASE WHEN cuento = ? THEN 1 ELSE 0 END), 0) AS p, COALESCE(SUM(CASE WHEN cuento = ? THEN 1 ELSE 0 END), 0) AS d, COALESCE(SUM(CASE WHEN cuento = ? THEN 1 ELSE 0 END), 0) AS c, COALESCE(SUM(CASE WHEN cuento = ? THEN 1 ELSE 0 END), 0) AS t FROM ruleta_giros").get(PASS, DEAL, CALL, BETA) as Promise<{ n: number; b: number; s: number; p: number; d: number; c: number; t: number }>,
  ]);
  return (
    <div className="mx-auto max-w-[760px]">
      <Link href="/members" className="inline-flex min-h-12 items-center gap-1 text-[16px] font-semibold text-mute hover:text-ink">
        ‹ Miembros
      </Link>
      <h1 className="mb-1 mt-1 text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-[#14161f] sm:text-[36px]">Árbol de regalos</h1>
      <p className="mb-5 text-[16px] text-mute">
        {OPEN ? "Abierta" : "Cerrada: pone «Abre muy pronto»"} · {count.n} regalos abiertos ({count.s} de Skool, {count.n - count.s} nuevos) · {count.b} con bono de {BONUS} · {count.p} de {PASSES} pases de 7 días · {count.d} descuentos · {count.c} de {CALLS.skool + CALLS.nuevo} llamadas (escríbeles tú para quedar) · {count.t} beta testers (mira que sean de Skool y mándales el enlace de entrar gratis). Solo lo ves tú.
      </p>
      {rows.length === 0 ? (
        <p className="rounded-[24px] bg-white p-6 text-[17px]">Todavía no ha abierto nadie ningún regalo.</p>
      ) : (
        <ul className="divide-y divide-black/[.07] overflow-hidden rounded-[24px] bg-white">
          {rows.map((r) => (
            <li key={r.id} className="px-5 py-4 text-[16px] [overflow-wrap:anywhere]">
              <b className="text-[17px]">{r.name}</b> · {r.grupo === "skool" ? "Skool" : "Nuevo"} · regalo del {dayOf(r.slot)}
              <span className="block text-mute">{r.email}</span>
              <span className={r.bono || BIGS.includes(r.cuento ?? 0) ? "font-bold" : ""}>{r.bono ? `★ Bono de ${BONUS}` : r.cuento === PASS ? "★ Pase: 7 días gratis" : r.cuento === DEAL ? `★ Descuento: ${usd(DEAL_TO)} al mes` : r.cuento === CALL ? "★ Llamada de 10 minutos contigo" : r.cuento === BETA ? "★ Beta tester de la nueva escuela" : (r.cuento ?? 0) >= GUIDE ? `Guía: ${r.title ?? "—"}` : (r.cuento ?? 0) > 1000 ? `Vídeo: ${VIDEOS.find((v) => v.num === r.cuento)?.title ?? "—"}` : `Cuento: ${r.title ?? "—"}`}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
