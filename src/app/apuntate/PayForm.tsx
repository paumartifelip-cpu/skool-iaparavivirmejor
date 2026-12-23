"use client";

import { store } from "@/lib/core/store";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useState } from "react";
import { money, type PlanView } from "@/components/billing/PlanPicker";
import { startCheckout, type CheckoutResult } from "@/lib/billing/billing-actions";
import { sounds } from "@/lib/core/fx";
import EmailField, { useEmailCheck } from "@/components/auth/EmailField";

const DRAFT = "apuntate";

const field =
  "w-full rounded-2xl bg-white px-4 py-[15px] text-[17px] text-[#14161f] placeholder-[#8e8e93] outline-none ring-1 ring-black/[.08] transition focus:ring-2 focus:ring-[#ff6a1a]";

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
    store.set(DRAFT, JSON.stringify({ name, email: mail, plan }), "session");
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
      className="flex flex-col lg:grid lg:grid-cols-[1fr_460px] lg:items-center lg:gap-14">
      <div>
      <h1 className="text-[34px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[40px] lg:text-[56px]">Hazte alumno</h1>
      <p className="mt-1.5 text-[17px] leading-snug text-[#4a5163] lg:mt-3 lg:text-[20px]">Cursos, clases en directo y comunidad.</p>
      {cancelled && (
        <p className="mt-4 rounded-2xl bg-white px-4 py-3 text-[15px] text-[#4a5163] ring-1 ring-black/[.08]">
          No se ha hecho ningún cobro. Puedes volver a intentarlo cuando quieras.
        </p>
      )}

      {/* Ordenador: la garantía grande a la izquierda, como antes. Lo mismo dicen las condiciones (/legal/condiciones). */}
      <section aria-label="Garantía de 7 días" className="mt-8 hidden rounded-[28px] bg-white/90 p-8 shadow-[0_20px_50px_-30px_rgba(0,0,0,.35)] backdrop-blur lg:block">
        <p className="text-[16px] font-semibold text-[#1e7d3a]">🛡️ Garantía de 7 días</p>
        <h2 className="mt-2 text-[32px] font-bold leading-[1.12] tracking-[-0.02em]">Pruébalo 7 días. Si no te gusta, te devolvemos todo el dinero.</h2>
        <ul className="mt-5 grid gap-3 text-[18px] font-semibold">
          {["Todo el dinero, hasta el último céntimo", "Sin preguntas", "Sin complicaciones: nos lo dices y ya está"].map((t) => (
            <li key={t} className="flex items-start gap-3">
              <span aria-hidden className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#1e7d3a] text-[14px] font-bold text-white">✓</span>
              {t}
            </li>
          ))}
        </ul>
      </section>
      </div>

      <div className="flex flex-col lg:rounded-[30px] lg:bg-white/80 lg:p-6 lg:shadow-[0_30px_70px_-35px_rgba(0,0,0,.4)] lg:ring-1 lg:ring-black/[.05] lg:backdrop-blur-xl">
      {/* Ordenador: los dos planes lado a lado, y al elegir uno el otro se hace pequeño (el movimiento de antes) */}
      <div role="radiogroup" aria-label="Elige tu plan" className="hidden grid-cols-2 gap-3 px-1 py-2 lg:grid">
        {plans.map((p) => {
          const on = p.plan === plan;
          const monthly = plans.find((x) => x.plan === "mensual");
          const save = p.plan === "anual" && monthly ? monthly.amount * 12 - p.amount : 0;
          return (
            <div key={p.plan} data-on={on} className={`plan-card grid ${p.plan === "mensual" ? "origin-right" : "origin-left"}`}>
              <button
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPlan(p.plan)}
                className={`relative rounded-3xl px-4 py-4 text-left transition ${on ? "bg-[#14161f] text-white shadow-[0_16px_30px_-14px_rgba(0,0,0,.5)]" : "bg-white text-[#14161f] ring-1 ring-black/10"}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-semibold opacity-70">{p.plan === "mensual" ? "Mensual" : "Anual"}</span>
                  <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[13px] ${on ? "plan-pop bg-[#ff6a1a] text-white" : "ring-2 ring-black/20"}`}>{on ? "✓" : ""}</span>
                </span>
                <span className="mt-2 block text-[30px] font-bold leading-none tracking-[-0.03em]">
                  {money(p.amount, p.currency)}
                  <span className="text-[15px] font-medium opacity-60"> / {p.plan === "mensual" ? "mes" : "año"}</span>
                </span>
                <span className="mt-2 block text-[13px] opacity-70">{p.plan === "mensual" ? "Sin permanencia" : `Ahorras ${money(save, p.currency)}`}</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Móvil: los planes en una sola tarjeta: el elegido con el círculo relleno (forma, no solo color) */}
      <div role="radiogroup" aria-label="Elige tu plan" className="mt-5 divide-y divide-black/[.07] overflow-hidden rounded-[22px] bg-white lg:hidden">
        {plans.map((p) => {
          const on = p.plan === plan;
          const monthly = plans.find((x) => x.plan === "mensual");
          const save = p.plan === "anual" && monthly ? monthly.amount * 12 - p.amount : 0;
          return (
            <button
              key={p.plan}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPlan(p.plan)}
              className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-black/[.02]"
            >
              <span aria-hidden className={`h-[22px] w-[22px] shrink-0 rounded-full ${on ? "border-[7px] border-[#14161f]" : "border-2 border-[#c7c7cc]"}`} />
              <span className="min-w-0 flex-1 text-[17px] font-bold">
                {money(p.amount, p.currency)}{" "}
                <span className="text-[15px] font-medium text-[#6b7080]">{p.plan === "mensual" ? "al mes · sin permanencia" : "al año"}</span>
              </span>
              {save > 0 && <span className="shrink-0 rounded-full bg-[#e7f6ec] px-2.5 py-1 text-[13px] font-bold text-[#1e7d3a]">Ahorras {money(save, p.currency)}</span>}
            </button>
          );
        })}
      </div>

      {/* La garantía, una sola vez. Lo mismo dicen las condiciones (/legal/condiciones). */}
      <p className="mt-3 flex items-center gap-2.5 rounded-2xl bg-[#e7f6ec] lg:hidden px-4 py-3 text-[15px] font-semibold leading-snug text-[#155c2c]">
        <span aria-hidden>🛡️</span>Pruébalo 7 días: si no te gusta, te devolvemos todo el dinero.
      </p>

      <div className="mt-4 grid gap-2.5 lg:mt-3">
        <input name="name" required autoComplete="name" placeholder="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} className={field} />
        <EmailField value={email} onChange={setEmail} check={check} className={field} light />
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
            className="absolute right-3 top-1/2 min-h-9 -translate-y-1/2 rounded-full bg-[#f2f2f6] px-3 text-[13px] font-semibold text-[#14161f] hover:bg-[#e8e8ee]"
          >
            {show ? "Ocultar" : "Ver"}
          </button>
        </div>
      </div>
      <p className="mt-1.5 px-2 text-[13px] text-[#6b7080]">Mínimo 8 letras o números. Apúntatela: la usarás para entrar.</p>

      <label className="mt-4 flex cursor-pointer items-start gap-3 px-1 text-[13px] leading-snug text-[#4a5163]">
        <input type="checkbox" name="acepto" required checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-0.5 h-[22px] w-[22px] shrink-0 accent-[#14161f]" />
        <span>
          Acepto las <Link href="/legal/condiciones" target="_blank" className="underline hover:text-[#14161f]">condiciones</Link> y la{" "}
          <Link href="/legal/privacidad" target="_blank" className="underline hover:text-[#14161f]">privacidad</Link>, y quiero entrar ya. Tengo 7
          días para pedir que me devuelvan todo el dinero. Al entrar al momento, esa garantía es la que vale, y no el desistimiento legal de 14 días.
        </span>
      </label>

      {/* Trampa para robots: invisible para las personas */}
      <input name="web" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />

      <p className="mt-4 text-center text-[15px] text-[#6b7080] lg:order-last lg:mt-3">
        ¿Ya eres alumno?{" "}
        <Link href="/login" className="font-semibold text-[#0a72ef] hover:underline">
          Entra aquí
        </Link>
      </p>

      {/* Pagar, siempre a la vista: se queda pegado abajo mientras se baja por el formulario. Si falta algo, avisa aquí mismo y lleva a esa casilla. */}
      <div className="sticky bottom-0 z-20 -mx-5 mt-3 bg-[#f2f2f6] px-5 pb-[max(.85rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-18px_24px_-14px_#f2f2f6] lg:static lg:mx-0 lg:bg-transparent lg:p-0 lg:shadow-none">
        {error && (
          <div role="alert" className="mb-3 rounded-2xl bg-[#fdecec] px-4 py-3 text-[15px] font-semibold text-[#b91c1c]">
            {error.error}
            {error.login && (
              <Link
                href="/login"
                onClick={() => store.set("login_email", email.trim().toLowerCase(), "session")}
                className="ml-2 font-bold text-[#14161f] underline"
              >
                Entrar ›
              </Link>
            )}
          </div>
        )}
        <button
          disabled={going}
          className="w-full rounded-full bg-[#ff6a1a] py-4 text-[18px] font-bold text-white transition hover:bg-[#f25c0c] disabled:opacity-70"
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
              )}
            </>
          )}
        </button>
        <p className="mt-2 text-center text-[13px] text-[#6b7080]">🔒 Pago seguro con Stripe · Tarjeta, Apple Pay o Google Pay</p>
      </div>
      </div>
    </form>
  );
}
