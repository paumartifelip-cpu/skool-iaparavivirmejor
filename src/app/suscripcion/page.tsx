import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ConsoleBackdrop from "@/components/about/ConsoleBackdrop";
import type { PlanView } from "@/components/billing/PlanPicker";
import { canEnter, getCurrentUser } from "@/lib/auth/auth";
import { membershipOf } from "@/lib/billing/membership";
import { planPrices } from "@/lib/billing/stripe";
import { getCommunity } from "@/lib/courses/queries";
import SubPanel from "./SubPanel";

export const metadata: Metadata = { title: "Mi suscripción", robots: { index: false } };

const FALLBACK: PlanView[] = [
  { plan: "mensual", amount: 5900, currency: "usd" },
  { plan: "anual", amount: 49700, currency: "usd" },
];

/** Mi suscripción: cómo está, cuándo se renueva, y los botones para gestionarla o volver a suscribirse. */
export default async function SuscripcionPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [c, m, prices] = await Promise.all([getCommunity(), membershipOf(user.id), planPrices().catch(() => [])]);
  const plans: PlanView[] = prices.length === 2 ? prices.map((p) => ({ plan: p.plan, amount: p.amount, currency: p.currency })) : FALLBACK;
  return (
    <ConsoleBackdrop name={c.name} avatar={c.avatar}>
      <main className="flex flex-1 items-start justify-center px-5 pb-16 pt-4 max-sm:px-4 max-sm:pb-6 sm:items-center">
        <SubPanel name={user.name} admin={user.role === "admin"} canEnter={canEnter(user)} m={m} plans={plans} />
      </main>
    </ConsoleBackdrop>
  );
}
