import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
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

/**
 * Mi suscripción: cómo está, cuándo se renueva, y los botones para gestionarla o volver a suscribirse.
 * Va fuera de la escuela (quien no ha pagado también tiene que poder verla), pero con su misma estética clara:
 * fondo gris, el logo arriba y tarjetas blancas (Pau, 17-12-2026; antes era la pantalla oscura de consola).
 */
export default async function SuscripcionPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [c, m, prices] = await Promise.all([getCommunity(), membershipOf(user.id), planPrices().catch(() => [])]);
  const plans: PlanView[] = prices.length === 2 ? prices.map((p) => ({ plan: p.plan, amount: p.amount, currency: p.currency })) : FALLBACK;
  const enter = canEnter(user);
  const legal = [
    ["/legal/aviso", "Aviso legal"],
    ["/legal/condiciones", "Condiciones"],
    ["/legal/privacidad", "Privacidad"],
    ["/legal/cookies", "Cookies"],
  ];
  return (
    <div className="flex min-h-screen flex-col bg-[#f2f2f6] text-ink">
      <header className="flex items-center gap-3 px-6 py-5 max-sm:px-4 max-sm:py-3 sm:px-10">
        <Link href={enter ? "/inicio" : "/"} className="flex min-h-12 min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo-192.png" alt="" className="h-10 w-10 shrink-0 rounded-[11px]" />
          <span className="truncate text-[16px] font-bold tracking-[-0.01em]">{c.name.replace(/\s*\(.*\)$/, "")}</span>
        </Link>
      </header>
      <main className="flex-1 px-5 pb-12 pt-4 max-sm:px-4 max-sm:pb-6 max-sm:pt-2 sm:pt-10">
        <SubPanel name={user.name} admin={user.role === "admin"} canEnter={enter} m={m} plans={plans} />
      </main>
      <footer className="flex flex-wrap justify-center gap-x-5 px-6 pb-5 text-[14px] text-[#6b7080] max-sm:px-3 max-sm:pb-2">
        {legal.map(([href, label]) => (
          <Link key={href} href={href} className="inline-flex min-h-11 items-center hover:text-ink">
            {label}
          </Link>
        ))}
      </footer>
    </div>
  );
}
