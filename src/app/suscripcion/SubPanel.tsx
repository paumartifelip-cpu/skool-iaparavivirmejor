"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import PlanPicker, { type PlanView } from "@/components/billing/PlanPicker";
import { openPortal, renewCheckout, type CheckoutResult } from "@/lib/billing/billing-actions";
import type { Membership } from "@/lib/billing/membership";
import { planCuando, planDaysLeft, planDia, PLAN_AVISO, trialDaysLeft, trialLeftText } from "@/lib/billing/trial";
import EmailAlertsCard from "@/app/(main)/perfil/EmailAlertsCard";
import { logoutAction } from "@/lib/courses/actions";

const fmt = (d: string) => new Date(d.replace(" ", "T") + "Z").toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
const PLAN = { mensual: "Mensual", anual: "Anual" } as Record<string, string>;

const ic = (d: ReactNode, cls = "h-[22px] w-[22px]") => (
  <svg viewBox="0 0 24 24" className={`${cls} shrink-0`} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);
const OK = <path d="m5 12.5 4.5 4.5L19 7.5" />;
const WARN = <><path d="M12 7.5v6" /><circle cx="12" cy="17" r=".8" fill="currentColor" /></>;
const STAR = <path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6Z" />;
const CARD_I = <><rect x="2.5" y="5.5" width="19" height="13" rx="2.5" /><path d="M2.5 10h19M6.5 15h4" /></>;
const CAL = <><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>;
const PLAN_I = <><path d="M4 6.5h16M4 12h16M4 17.5h10" /></>;
const CHEV = <path d="m9.5 6 6 6-6 6" />;

const ROW = "flex min-h-[64px] w-full items-center gap-3.5 px-5 py-2.5 text-left max-sm:px-4";
const Bolita = ({ children }: { children: ReactNode }) => <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f2f2f6] text-[#3a3a3c]">{children}</span>;
const Textos = ({ title, sub }: { title: ReactNode; sub?: ReactNode }) => (
  <span className="min-w-0 flex-1">
    <span className="block text-[17px] leading-snug text-ink">{title}</span>
    {sub && <span className="block text-[15px] leading-snug text-[#8e8e93]">{sub}</span>}
  </span>
);

/**
 * Mi suscripción con la estética nueva (Pau, 17-12-2026): fondo gris claro, título grande, una tarjeta blanca con cómo
 * está (con su icono: marca si está activa, aviso si no) y, debajo, los datos del plan en lista y «Gestionar».
 * Solo la ve la propia persona: los pagos de cada uno no los ve nadie más (Pau, desde el panel de Stripe).
 */
export default function SubPanel({ name, admin, canEnter, m, plans, alerts = true }: { name: string; admin: boolean; canEnter: boolean; alerts?: boolean; m: Membership; plans: PlanView[] }) {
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

  const active = !!m.status && ["active", "trialing", "past_due"].includes(m.status);
  // Con acceso libre puede seguir teniendo una suscripción que se cobra: hay que decírselo
  const paying = active;
  const freeButCharged = m.access === "libre" && active && !m.cancel;
  // Prueba gratis (enlace de 7 días o 1 mes) sin haber pagado todavía: dentro de plazo (canEnter) o terminada
  const trial = m.access === "pago" && !m.status && !!m.trialUntil;
  const left = trial ? trialDaysLeft(m.trialUntil) : 0;
  // Viene de Skool con su plan pagado: su día, y desde 15 días antes el botón para escribir a Pau (sin precios: lo habla con él)
  const skool = trial && m.skool;
  const quedan = skool ? planDaysLeft(m.trialUntil!) : 0;
  const renovar = skool && (!canEnter || quedan <= PLAN_AVISO);
  const trouble = !canEnter || (paying && m.status === "past_due");
  const title = admin
    ? "Eres administrador"
    : m.access === "libre"
      ? "Tienes acceso libre"
      : skool
        ? canEnter
          ? `Tu plan ${renovar ? "acaba" : "está pagado hasta"} el ${planDia(m.trialUntil!)}`
          : "Tu plan ha acabado"
      : trial
        ? canEnter
          ? trialLeftText(left)
          : "Tu prueba gratis ha terminado"
        : paying
          ? m.status === "past_due"
            ? "Hay un problema con el cobro"
            : "Tu suscripción está activa"
          : "Tu suscripción no está activa";
  const text = admin
    ? "Entras siempre, sin pagar."
    : m.access === "libre"
      ? freeButCharged
        ? "Pau te ha dado acceso a la escuela, pero tu suscripción sigue activa y se te seguirá cobrando. Si no la quieres, cancélala abajo, en «Gestionar mi suscripción»."
        : "Pau te ha dado acceso a la escuela: no tienes que pagar nada."
      : skool
        ? canEnter
          ? renovar
            ? `${planCuando(quedan)} Si quieres seguir, escribe a Pau y te dirá cómo renovarlo. Todo lo que has hecho se guarda.`
            : "Es el plan que pagaste en Skool: también vale aquí y ahora no pagas nada. Te avisaremos 15 días antes de que acabe. Entra siempre con este mismo email y no perderás nada."
          : `Acabó el ${planDia(m.trialUntil!)}. Tus lecciones, tus monedas y tu colección están guardadas. Escribe a Pau y te dirá cómo renovarlo.`
      : trial
        ? canEnter
          ? `Estás probando la escuela gratis hasta el ${fmt(m.trialUntil!)}. Para seguir después, hazte miembro cuando quieras: todo lo que hagas se guarda.`
          : `Hola, ${name.split(" ")[0]}. Para seguir entrando en los cursos y la comunidad, elige un plan. Tus lecciones, tus monedas y tu colección te esperan.`
        : paying
          ? m.status === "past_due"
            ? "El último cobro no ha podido hacerse. Stripe lo volverá a intentar: revisa tu tarjeta para no perder el acceso."
            : m.cancel
              ? "La cancelaste: no se te volverá a cobrar."
              : "Todo en orden. No tienes que hacer nada."
          : `Hola, ${name.split(" ")[0]}. Para volver a entrar en los cursos y la comunidad, elige un plan. Tu progreso, tus personajes y tu colección te esperan.`;
  // El color del circulito va con su forma (marca o aviso), no solo con el tono
  const badge = trouble ? "bg-[#fdecec] text-[#b91c1c]" : admin || m.access === "libre" || trial ? "bg-[#fff1e8] text-[#c2410c]" : "bg-[#e7f6ec] text-[#15803d]";
  const badgeIcon = trouble ? WARN : admin || m.access === "libre" || trial ? STAR : OK;

  return (
    <div className="mx-auto w-full max-w-[640px]">
      <header className="mb-6">
        <p className="text-[20px] font-medium leading-tight text-[#6b7080] sm:text-[24px]">Tu cuenta</p>
        <h1 className="text-[34px] font-extrabold leading-[1.1] tracking-[-0.02em] text-[#14161f] sm:text-[48px]">Mi suscripción</h1>
      </header>

      <section className="rounded-[28px] bg-white p-6 max-sm:rounded-[24px] max-sm:p-5">
        <div className="flex items-start gap-4">
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${badge}`}>{ic(badgeIcon, "h-6 w-6")}</span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.01em] text-ink">{title}</h2>
            <p className="mt-1 text-[17px] leading-snug text-ink-2">{text}</p>
          </div>
        </div>

        {renovar && (
          <a href="/api/renovar-whatsapp" target="_blank" rel="noreferrer" className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center rounded-full bg-[#14161f] px-6 text-[18px] font-semibold text-white hover:bg-black">
            Escribir a Pau por WhatsApp
          </a>
        )}
        {!skool && (!canEnter || trial) && (
          <>
            <div className="mt-7">
              <PlanPicker plans={plans} value={plan} onChange={setPlan} light />
            </div>
            <button
              disabled={pending}
              onClick={() => go(() => renewCheckout(plan))}
              className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center rounded-full bg-[#ff6a1a] px-6 text-[18px] font-semibold text-white transition-colors hover:bg-[#f25c0c] active:bg-[#e2530a] disabled:opacity-60"
            >
              {pending ? "Abriendo el pago seguro…" : trial ? "Hacerme miembro" : "Volver a suscribirme"}
            </button>
          </>
        )}
      </section>

      {(paying || m.customer) && (
        <div className="mt-6 divide-y divide-black/[.07] overflow-hidden rounded-[28px] bg-white max-sm:mt-4 max-sm:rounded-[24px]">
          {paying && m.plan && (
            <div className={ROW}>
              <Bolita>{ic(PLAN_I)}</Bolita>
              <Textos title="Plan" sub={PLAN[m.plan] ?? m.plan} />
            </div>
          )}
          {paying && m.until && (
            <div className={ROW}>
              <Bolita>{ic(CAL)}</Bolita>
              <Textos title={m.cancel ? "Tienes acceso hasta el" : "Se renueva sola el"} sub={fmt(m.until)} />
            </div>
          )}
          {m.customer && (
            <button type="button" disabled={pending} onClick={() => go(openPortal)} className={`${ROW} hover:bg-black/[.02] active:bg-black/[.04] disabled:opacity-60`}>
              <Bolita>{ic(CARD_I)}</Bolita>
              <Textos title={pending ? "Abriendo…" : "Gestionar mi suscripción"} sub="Cambiar la tarjeta, ver tus facturas, pasar a anual o cancelar" />
              <span className="text-[#c7c7cc]">{ic(CHEV, "h-5 w-5")}</span>
            </button>
          )}
        </div>
      )}

      {!canEnter && (
        <div className="mt-6 overflow-hidden rounded-[28px] bg-white max-sm:mt-4 max-sm:rounded-[24px]">
          <EmailAlertsCard enabled={alerts} />
        </div>
      )}

      {err && (
        <p role="alert" className="mt-4 rounded-[20px] bg-[#fdecec] px-5 py-4 text-[16px] font-semibold text-[#b91c1c]">
          {err}
        </p>
      )}

      <div className="mt-8 flex flex-col items-center gap-2 sm:flex-row sm:justify-center sm:gap-4">
        {canEnter && (
          <Link href="/inicio" className="inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#14161f] px-7 text-[17px] font-semibold text-white hover:bg-black sm:w-auto">
            Volver a la escuela
          </Link>
        )}
        <form action={logoutAction} className="max-sm:w-full">
          <button className="inline-flex min-h-[52px] w-full items-center justify-center rounded-full px-6 text-[17px] font-semibold text-[#6b7080] hover:bg-black/[.04]">Cerrar sesión</button>
        </form>
      </div>
    </div>
  );
}
