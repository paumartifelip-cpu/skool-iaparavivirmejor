import Link from "next/link";
import { notFound } from "next/navigation";
import { money } from "@/components/billing/money";
import { requireUser } from "@/lib/auth/auth";
import { listCoupons, stripeReady, type CouponRow, type PlanPrice } from "@/lib/billing/stripe";
import Copiar from "./Copiar";

export const metadata = { title: "Cupones" };

const day = (sec: number) => new Date(sec * 1000).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
const lasts = (c: CouponRow) => (c.months === null ? "De por vida" : c.months === 0 ? "Solo el primer pago" : `Durante ${c.months} ${c.months === 1 ? "mes" : "meses"}`);
const used = (c: CouponRow) => (c.max ? `Usado ${c.uses} de ${c.max}` : c.uses === 0 ? "Sin usar" : c.uses === 1 ? "Usado 1 vez" : `Usado ${c.uses} veces`);

/** Un color por ficha. Pau es daltónico: cambian también en claro y oscuro, y cada una lleva su dibujo y su nombre. */
const COLORS = ["bg-[#1d3f8f] text-white", "bg-[#ffd23f] text-[#14161f]", "bg-[#14161f] text-white", "bg-[#a9d3ff] text-[#14161f]", "bg-[#ff8a3d] text-[#14161f]", "bg-[#d9ccff] text-[#14161f]"];
const icon = (c: CouponRow) => (/3x2/i.test(c.name) ? "👥" : Object.values(c.amounts).every((n) => n === 0) ? "🎁" : /año/i.test(c.name) ? "📅" : "🎟️");

/** Todas las fichas iguales: nombre, código, lo que se paga al mes y al año, y cuánto dura. */
function Card({ c, prices, color }: { c: CouponRow; prices: PlanPrice[]; color: string }) {
  return (
    <li className="overflow-hidden rounded-[24px] bg-white">
      <h2 className={`flex min-h-[68px] items-center gap-3 px-5 py-3 text-[21px] font-extrabold leading-tight ${color}`}>
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-[22px]">{icon(c)}</span>
        {c.name}
      </h2>
      <div className="p-5 pt-4">
      <div className="flex items-center justify-between gap-3 rounded-[18px] bg-[#f2f2f6] py-2 pl-4 pr-2">
        <b className="min-w-0 text-[19px] tracking-[.03em] [overflow-wrap:anywhere]">{c.code}</b>
        <Copiar code={c.code} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        {prices.map((p) => {
          const n = c.amounts[p.plan];
          return (
            <div key={p.plan}>
              <dt className="text-[16px] text-mute">{p.plan === "mensual" ? "Al mes" : "Al año"}</dt>
              <dd className={n === undefined ? "text-[18px] leading-[34px] text-mute" : "text-[26px] font-extrabold leading-[34px] tracking-[-0.02em]"}>{n === undefined ? "No vale" : n === 0 ? "Gratis" : money(n, p.currency)}</dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-3 border-t border-black/[.07] pt-3 text-[16px] text-mute">
        {lasts(c)} · {used(c)}
        {c.until ? ` · Caduca el ${day(c.until)}` : ""}
      </p>
      </div>
    </li>
  );
}

/** Solo Pau: los cupones de la escuela que funcionan, leídos de Stripe en el momento, con lo que paga la gente con cada uno. */
export default async function CuponesPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  const data = stripeReady() ? await listCoupons().catch((e: Error) => (console.error("[stripe] cupones", e.message), null)) : null;
  return (
    <div className="mx-auto max-w-[980px]">
      <Link href="/members" className="inline-flex min-h-12 items-center gap-1 text-[16px] font-semibold text-mute hover:text-ink">
        ‹ Miembros
      </Link>
      <h1 className="mb-1 mt-1 text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-[#14161f] sm:text-[36px]">Cupones</h1>
      <p className="mb-5 text-[17px] leading-snug text-mute">Los que funcionan ahora, del más caro al más barato. Solo los ves tú.</p>
      {!data ? (
        <p role="alert" className="rounded-[24px] bg-white p-5 text-[17px]">Ahora no se pueden leer los cupones de Stripe. Recarga la página en un momento.</p>
      ) : !data.rows.length ? (
        <p className="rounded-[24px] bg-white p-5 text-[17px]">Ahora no hay ningún cupón que funcione.</p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">{data.rows.map((c, i) => <Card key={c.id} color={COLORS[i % COLORS.length]} c={c} prices={data.prices} />)}</ul>
      )}
    </div>
  );
}
