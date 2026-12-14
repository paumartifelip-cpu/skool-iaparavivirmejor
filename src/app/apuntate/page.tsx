import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import ConsoleBackdrop from "@/components/about/ConsoleBackdrop";
import type { PlanView } from "@/components/billing/PlanPicker";
import { getCurrentUser } from "@/lib/auth/auth";
import { planPrices } from "@/lib/billing/stripe";
import { getCommunity } from "@/lib/courses/queries";
import PayForm from "./PayForm";

export const metadata: Metadata = { title: "Hazte alumno" };

/** Si Stripe no contesta, se enseñan los precios de siempre (el cobro siempre usa el precio real de Stripe). */
const FALLBACK: PlanView[] = [
  { plan: "mensual", amount: 5900, currency: "usd" },
  { plan: "anual", amount: 49700, currency: "usd" },
];

/** Para quien todavía no es alumno: elige plan, pone sus datos y paga con Stripe. Al volver ya está dentro. */
export default async function ApuntatePage({ searchParams }: { searchParams: Promise<{ plan?: string; cancelado?: string }> }) {
  if (await getCurrentUser()) redirect("/classroom");
  const [c, sp, prices] = await Promise.all([getCommunity(), searchParams, planPrices().catch(() => [])]);
  const plans: PlanView[] = prices.length === 2 ? prices.map((p) => ({ plan: p.plan, amount: p.amount, currency: p.currency })) : FALLBACK;
  return (
    <ConsoleBackdrop
      name={c.name}
      avatar={c.avatar}
      right={
        <Link href="/login" className="hidden rounded-full bg-white/10 px-4 py-2 text-[14px] font-semibold text-white ring-1 ring-white/15 backdrop-blur hover:bg-white/15 sm:block">
          Ya soy alumno · Entrar
        </Link>
      }
    >
      <main className="flex flex-1 items-start justify-center px-5 pb-16 pt-4 sm:items-center">
        <PayForm plans={plans} initialPlan={sp.plan === "anual" ? "anual" : "mensual"} cancelled={sp.cancelado === "1"} />
      </main>
    </ConsoleBackdrop>
  );
}
