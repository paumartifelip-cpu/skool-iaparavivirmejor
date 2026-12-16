"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useState } from "react";
import PlanPicker, { money, type PlanView } from "@/components/billing/PlanPicker";
import { startCheckout, type CheckoutResult } from "@/lib/billing/billing-actions";
import { sounds } from "@/lib/core/fx";
import EmailField, { useEmailCheck } from "@/components/auth/EmailField";

const DRAFT = "apuntate";

const field =
  "w-full rounded-2xl bg-white/[.07] px-5 py-4 text-[17px] text-white placeholder-white/40 outline-none ring-1 ring-white/15 transition focus:ring-2 focus:ring-[#0a72ef]";

/** Lleva a la casilla que falta: el botón de pagar está siempre a la vista, y esa casilla puede quedar lejos. */
function goTo(field: string) {
  const el = document.querySelector<HTMLInputElement>(`form input[name="${field}"]`);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: "center", behavior: "smooth" });
}

/**
 * Hazte alumno: plan, nombre, email y contraseña, y a pagar a Stripe. Al volver pagado ya está dentro.
 * Pensado para gente con poca práctica: pocos campos, textos claros y el email repetido en grande para revisarlo.
 */
export default function PayForm({ plans, initialPlan, cancelled }: { plans: PlanView[]; initialPlan: "mensual" | "anual"; cancelled: boolean }) {
  const [plan, setPlan] = useState<"mensual" | "anual">(initialPlan);
  const [show, setShow] = useState(false);
  // Todo controlado: si algo falla, no se borra lo que ya había escrito (ni la contraseña ni la casilla).
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ok, setOk] = useState(false);
  const check = useEmailCheck(email);

  // Si vuelve atrás desde Stripe (o recarga), lo que ya había escrito sigue ahí (menos la contraseña).
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const d = JSON.parse(sessionStorage.getItem(DRAFT) || "null") as { name?: string; email?: string; plan?: string } | null;
        if (!d) return;
        if (d.name) setName(d.name);
        if (d.email) setEmail(d.email);
        if (d.plan === "anual" || d.plan === "mensual") setPlan(d.plan);
      } catch {}
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const [state, action, pending] = useActionState(async (prev: CheckoutResult | null, f: FormData) => {
    f.set("plan", plan);
    // Avisos claros en vez de los del navegador («Aumenta la longitud del texto…»)
    const mail = email.trim().replace(/\s+/g, "");
    if (!name.trim()) return goTo("name"), { error: "Escribe tu nombre." };
    if (!/^[^@]+@[^@]+\.[^@]+$/.test(mail)) return goTo("email"), { error: "Revisa tu email: le falta algo (por ejemplo, la @ o el «.com»)." };
    if (check.stop()) return goTo("email"), null; // email que parece mal escrito: se lo preguntamos antes de seguir
    if (password.length < 8) return goTo("password"), { error: `La contraseña necesita al menos 8 letras o números (ahora tiene ${password.length}).` };
    if (!ok) return goTo("acepto"), { error: "Marca la casilla de las condiciones para poder seguir." };
    sessionStorage.setItem(DRAFT, JSON.stringify({ name, email: mail, plan }));
    const r = await startCheckout(prev, f);
    if ("url" in r) window.location.assign(r.url);
    return r;
  }, null);
  const error = state && "error" in state ? state : null;
  const going = pending || (state !== null && "url" in state);
  const chosen = plans.find((p) => p.plan === plan);

  useEffect(() => {
    if (error) sounds.wrong();
  }, [error]);

  return (
    <form
      // Sin «action={…}»: React vaciaría el formulario tras cada aviso (y la casilla aparecería sin marcar).
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        startTransition(() => action(f));
      }}
      noValidate
      className="mx-auto grid w-full max-w-[460px] gap-x-12 gap-y-5 lg:max-w-[1040px] lg:grid-cols-[1fr_460px] lg:gap-y-6">
      <div className="lg:self-center">
        <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.03em] lg:text-[52px]">Hazte alumno</h1>
        <p className="mt-1 text-[16px] leading-snug text-white/70 lg:mt-3 lg:text-[19px]">Cursos, clases en directo y comunidad.</p>
        {cancelled && (
          <p className="mt-4 rounded-2xl bg-white/[.08] px-4 py-3 text-[15px] text-white/85 ring-1 ring-white/15">
            No se ha hecho ningún cobro. Puedes volver a intentarlo cuando quieras.
          </p>
        )}
      </div>

      <div className="lg:self-end">
        <PlanPicker plans={plans} value={plan} onChange={setPlan} compact />
      </div>

      {/* La garantía, clara pero sin empujar el pago hacia abajo. Lo mismo dicen las condiciones (/legal/condiciones). */}
      <section aria-label="Garantía de 7 días" className="rounded-3xl bg-[#34c759]/[.14] p-5 ring-2 ring-[#34c759]/60 lg:self-start lg:p-8">
        <p className="hidden text-[16px] font-semibold text-[#7ee29a] lg:block">🛡️ Garantía de 7 días</p>
        <h2 className="text-[23px] font-bold leading-[1.15] tracking-[-0.02em] lg:mt-3 lg:text-[36px] lg:leading-[1.1]">
          <span className="lg:hidden">🛡️ </span>Pruébalo 7 días. Si no te gusta, te devolvemos todo el dinero.
        </h2>
        <p className="mt-2 text-[16px] font-medium leading-snug text-[#7ee29a] lg:hidden">Sin preguntas. Sin complicaciones.</p>
        <ul className="mt-5 hidden gap-3 text-[19px] font-semibold lg:grid">
          {["Todo el dinero, hasta el último céntimo", "Sin preguntas", "Sin complicaciones: nos lo dices y ya está"].map((t) => (
            <li key={t} className="flex items-start gap-3">
              <span aria-hidden className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#34c759] text-[14px] font-bold text-[#04210d]">✓</span>
              {t}
            </li>
          ))}
        </ul>
      </section>

      <div className="min-w-0">
      <div className="grid gap-3">
        <input name="name" required autoComplete="name" placeholder="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} className={field} />
        <EmailField value={email} onChange={setEmail} check={check} className={field} />
        <div className="relative">
          <input
            name="password"
            type={show ? "text" : "password"}
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Elige una contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${field} pr-24`}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-semibold text-white/85 hover:bg-white/20"
          >
            {show ? "Ocultar" : "Ver"}
          </button>
        </div>
      </div>
      <p className="mt-1 px-2 text-[13px] text-white/45">Mínimo 8 letras o números. Apúntatela: la usarás para entrar.</p>

      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl bg-white/[.05] p-4 text-[14px] leading-snug text-white/75 ring-1 ring-white/10">
        <input type="checkbox" name="acepto" required checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#0a72ef]" />
        <span>
          Acepto las <Link href="/legal/condiciones" target="_blank" className="underline hover:text-white">condiciones</Link> y la{" "}
          <Link href="/legal/privacidad" target="_blank" className="underline hover:text-white">privacidad</Link>, y quiero entrar ya. Tengo 7
          días para pedir que me devuelvan todo el dinero. Al entrar al momento, esa garantía es la que vale, y no el desistimiento legal de 14 días.
        </span>
      </label>

      {/* Trampa para robots: invisible para las personas */}
      <input name="web" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />

      <p className="mt-4 text-center text-[13px] text-white/50">🔒 Pago seguro con Stripe · Tarjeta, Apple Pay o Google Pay</p>
      <p className="mt-2 text-center text-[15px] text-white/60">
        ¿Ya eres alumno?{" "}
        <Link href="/login" className="font-semibold text-[#64b5ff] hover:underline">
          Entra aquí
        </Link>
      </p>
      </div>

      {/* Pagar, siempre a la vista: se queda pegado abajo mientras se baja por el formulario. Si falta algo, avisa aquí mismo y lleva a esa casilla. */}
      <div className="sticky bottom-0 z-20 -mx-5 bg-[#070a17] px-5 pb-[max(.85rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-18px_30px_-12px_#070a17] lg:col-start-2 lg:mx-0 lg:rounded-t-3xl lg:px-0">
        {error && (
          <div role="alert" className="mb-3 rounded-2xl bg-[#4a1512] px-4 py-3 text-[15px] text-[#ffb4ae] ring-1 ring-[#ff453a]/40">
            {error.error}
            {error.login && (
              <Link
                href="/login"
                onClick={() => sessionStorage.setItem("login_email", email.trim().toLowerCase())}
                className="ml-2 font-semibold text-white underline"
              >
                Entrar ›
              </Link>
            )}
          </div>
        )}
        <button
          disabled={going}
          className="ps-sel ps-big w-full rounded-full bg-[#0a72ef] py-4 text-[18px] font-semibold text-white transition hover:bg-[#1a82ff] disabled:opacity-70"
        >
          {going ? (
            "Abriendo el pago seguro…"
          ) : (
            <>
              Pagar{" "}
              {chosen && (
                <span key={plan} className="price-in">
                  {money(chosen.amount, chosen.currency)} al {plan === "anual" ? "año" : "mes"}
                </span>
              )}{" "}
              ›
            </>
          )}
        </button>
        <p className="mt-2 text-center text-[14px] font-semibold text-[#7ee29a]">Si no te gusta, te devolvemos todo</p>
      </div>
    </form>
  );
}
