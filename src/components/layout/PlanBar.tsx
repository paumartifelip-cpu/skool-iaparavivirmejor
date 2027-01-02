"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { planCuando, planDaysLeft, planDia, PLAN_AVISO } from "@/lib/billing/trial";

/**
 * Quien viene de Skool con su plan pagado (Pau, 2-1-2027): en Inicio, hasta qué día lo tiene. Desde 15 días antes,
 * en todas las páginas y con el botón para preguntarle a Pau por WhatsApp cómo renovarlo.
 */
export default function PlanBar({ until }: { until: string }) {
  const path = usePathname();
  const n = planDaysLeft(until);
  const avisa = n <= PLAN_AVISO;
  if (!avisa && path !== "/inicio") return null;
  return (
    <div role="status" data-trial className={`mb-5 flex flex-wrap items-center gap-3 rounded-[22px] px-5 py-4 sm:flex-nowrap ${avisa ? "bg-[#14161f] text-white" : "bg-white text-[#14161f]"}`}>
      <p className="min-w-0 flex-1 basis-full text-[17px] font-semibold leading-snug sm:basis-auto">
        {avisa ? `Tu plan acaba el ${planDia(until)}` : `Tu plan está pagado hasta el ${planDia(until)}`}
        <span data-trial-sub className={`mt-0.5 block text-[16px] font-normal ${avisa ? "text-white/80" : "text-[#4a5163]"}`}>
          {avisa ? `${planCuando(n)} Para seguir, escribe a Pau y te dirá cómo renovarlo.` : "Es tu plan de Skool: aquí no pagas nada ahora."}
        </span>
      </p>
      {avisa ? (
        <a href="/api/renovar-whatsapp" target="_blank" rel="noreferrer" className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-white px-5 text-[16px] font-semibold text-[#14161f] hover:bg-[#ececf1] max-sm:w-full">
          Escribir a Pau por WhatsApp
        </a>
      ) : (
        <Link href="/suscripcion" className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-[#f2f2f6] px-5 text-[16px] font-semibold hover:bg-[#e8e8ee] max-sm:w-full">
          Ver mi plan
        </Link>
      )}
    </div>
  );
}
