"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import PlanPicker, { type PlanView } from "@/components/billing/PlanPicker";
import { openPortal, renewCheckout, type CheckoutResult } from "@/lib/billing/billing-actions";
import type { Membership } from "@/lib/billing/membership";
import { logoutAction } from "@/lib/courses/actions";

const fmt = (d: string) => new Date(d.replace(" ", "T") + "Z").toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
const PLAN = { mensual: "Mensual", anual: "Anual" } as Record<string, string>;

export default function SubPanel({ name, admin, canEnter, m, plans }: { name: string; admin: boolean; canEnter: boolean; m: Membership; plans: PlanView[] }) {
  const [plan, setPlan] = useState<"mensual" | "anual">(m.plan === "anual" ? "anual" : "mensual");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const go = (fn: () => Promise<CheckoutResult>) =>
    start(async () => {
      setErr(null);
      const r = await fn();
      if ("url" in r) window.location.assign(r.url);
      else setErr(r.error);
    });

  const paying = m.access === "pago" && canEnter;
  const title = admin ? "Eres administrador" : m.access === "libre" ? "Tienes acceso libre" : paying ? "Tu suscripción está activa" : "Tu suscripción no está activa";
  const text = admin
    ? "Entras siempre, sin pagar."
    : m.access === "libre"
      ? "Pau te ha dado acceso a la escuela: no tienes que pagar nada."
      : paying
        ? m.status === "past_due"
          ? "El último cobro no ha podido hacerse. Stripe lo volverá a intentar: revisa tu tarjeta para no perder el acceso."
          : m.until
            ? m.cancel
              ? `La cancelaste: tienes acceso hasta el ${fmt(m.until)} y no se te volverá a cobrar.`
              : `Plan ${PLAN[m.plan ?? ""] ?? ""}. Se renueva sola el ${fmt(m.until)}.`
            : `Plan ${PLAN[m.plan ?? ""] ?? ""}.`
        : `Hola, ${name.split(" ")[0]}. Para volver a entrar en los cursos y la comunidad, elige un plan. Tu progreso, tus personajes y tu colección te esperan.`;

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <h1 className="text-[34px] max-sm:text-[26px] font-semibold leading-tight tracking-[-0.03em]">{title}</h1>
      <p className="mt-3 text-[17px] leading-snug text-white/75">{text}</p>

      {!canEnter && (
        <>
          <div className="mt-7">
            <PlanPicker plans={plans} value={plan} onChange={setPlan} />
          </div>
          <button
            disabled={pending}
            onClick={() => go(() => renewCheckout(plan))}
            className="ps-sel ps-big mt-6 w-full rounded-full bg-[#0a72ef] py-4 text-[18px] font-semibold text-white disabled:opacity-70"
          >
            {pending ? "Abriendo el pago seguro…" : "Volver a suscribirme ›"}
          </button>
        </>
      )}

      {m.customer && (
        <button
          disabled={pending}
          onClick={() => go(openPortal)}
          className={`ps-sel ps-big mt-4 w-full rounded-full py-4 text-[17px] font-semibold disabled:opacity-70 ${canEnter ? "bg-[rgb(255,255,255)] text-[#0a0d1c]" : "bg-white/10 text-white ring-1 ring-white/20"}`}
        >
          {pending ? "Abriendo…" : "Gestionar mi suscripción ›"}
        </button>
      )}
      {m.customer && <p className="mt-2 text-center text-[13px] text-white/50">Cambiar la tarjeta, ver tus facturas, pasar a anual o cancelar.</p>}

      {err && (
        <p role="alert" className="mt-4 rounded-2xl bg-[#ff453a]/15 px-4 py-3 text-[15px] text-[#ffb4ae] ring-1 ring-[#ff453a]/30">
          {err}
        </p>
      )}

      <div className="mt-8 flex items-center justify-center gap-6 max-sm:flex-col max-sm:gap-2 text-[15px]">
        {canEnter && (
          <Link href="/inicio" className="font-semibold text-[#64b5ff] hover:underline max-sm:grid max-sm:min-h-[50px] max-sm:w-full max-sm:place-items-center max-sm:rounded-full max-sm:bg-[#0a72ef] max-sm:text-[18px] max-sm:text-white">
            ‹ Volver a la escuela
          </Link>
        )}
        <form action={logoutAction}>
          <button className="text-white/55 hover:text-white max-sm:min-h-12 max-sm:px-6">Cerrar sesión</button>
        </form>
      </div>
    </div>
  );
}
