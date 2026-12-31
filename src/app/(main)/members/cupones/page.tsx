import Link from "next/link";
import { notFound } from "next/navigation";
import { money } from "@/components/billing/money";
import { requireUser } from "@/lib/auth/auth";
import { listCoupons, stripeReady, type CouponRow, type PlanPrice } from "@/lib/billing/stripe";
import Copiar from "./Copiar";

export const metadata = { title: "Cupones" };

const day = (sec: number) => new Date(sec * 1000).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
const lasts = (c: CouponRow) => (c.months === null ? "Para siempre" : c.months === 0 ? "Solo en el primer pago" : `Durante ${c.months} ${c.months === 1 ? "mes" : "meses"}`);
const used = (c: CouponRow) => `${c.uses === 0 ? "Sin usar" : c.uses === 1 ? "Usado 1 vez" : `Usado ${c.uses} veces`}${c.max ? ` de ${c.max}` : ""}`;

function Card({ c, prices }: { c: CouponRow; prices: PlanPrice[] }) {
  return (
    <li className="rounded-[24px] bg-white p-5">
      <p className="text-[18px] font-bold leading-snug">{c.name}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <b className="text-[24px] tracking-[.03em] [overflow-wrap:anywhere]">{c.code}</b>
        {c.on && <Copiar code={c.code} />}
      </div>
      <ul className="mt-3 space-y-1 text-[17px]">
        {prices.map((p) => {
          const n = c.amounts[p.plan];
          return n === undefined ? null : (
            <li key={p.plan}>
              <span className="text-mute">{p.plan === "mensual" ? "Plan mensual:" : "Plan anual:"}</span> <s className="text-mute">{money(p.amount, p.currency)}</s>{" "}
              <b>{n === 0 ? "gratis" : `${money(n, p.currency)} al ${p.plan === "mensual" ? "mes" : "año"}`}</b>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[16px] leading-snug text-mute">
        {lasts(c)} · {used(c)}
        {c.until ? ` · Caduca el ${day(c.until)}` : ""}
      </p>
    </li>
  );
}

/** Solo Pau: todos los cupones de la escuela, leídos de Stripe en el momento, con lo que paga la gente con cada uno. */
export default async function CuponesPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  const data = stripeReady() ? await listCoupons().catch((e: Error) => (console.error("[stripe] cupones", e.message), null)) : null;
  const on = data?.rows.filter((c) => c.on) ?? [];
  const off = data?.rows.filter((c) => !c.on) ?? [];
  return (
    <div className="mx-auto max-w-[760px]">
      <Link href="/members" className="inline-flex min-h-12 items-center gap-1 text-[16px] font-semibold text-mute hover:text-ink">
        ‹ Miembros
      </Link>
      <h1 className="mb-1 mt-1 text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-[#14161f] sm:text-[36px]">Cupones</h1>
      <p className="mb-5 text-[17px] leading-snug text-mute">La gente los pone en «Apúntate», donde dice «¿Tienes un cupón?». Esta página solo la ves tú.</p>
      {!data ? (
        <p role="alert" className="rounded-[24px] bg-white p-5 text-[17px]">Ahora no se pueden leer los cupones de Stripe. Recarga la página en un momento.</p>
      ) : (
        <>
          <h2 className="mb-3 text-[22px] font-extrabold">✓ Funcionan ahora ({on.length})</h2>
          {on.length ? <ul className="grid gap-3">{on.map((c) => <Card key={c.id} c={c} prices={data.prices} />)}</ul> : <p className="rounded-[24px] bg-white p-5 text-[17px]">No hay ninguno.</p>}
          {!!off.length && (
            <details className="mt-6">
              <summary className="min-h-12 cursor-pointer py-3 text-[18px] font-bold">Ya no funcionan ({off.length})</summary>
              <ul className="mt-2 grid gap-3">{off.map((c) => <Card key={c.id} c={c} prices={data.prices} />)}</ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
