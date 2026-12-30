import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LightEntry from "@/components/about/LightEntry";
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
  if (await getCurrentUser()) redirect("/inicio");
  const [c, sp, prices] = await Promise.all([getCommunity(), searchParams, planPrices().catch(() => [])]);
  const plans: PlanView[] = prices.length === 2 ? prices.map((p) => ({ plan: p.plan, amount: p.amount, currency: p.currency })) : FALLBACK;
  return (
    <LightEntry name={c.name} wall="short" desk="wide" fit>
      <PayForm plans={plans} initialPlan={sp.plan === "anual" ? "anual" : "mensual"} cancelled={sp.cancelado === "1"} />
    </LightEntry>
  );
}
