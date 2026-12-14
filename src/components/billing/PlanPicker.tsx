"use client";

export type PlanView = { plan: "mensual" | "anual"; amount: number; currency: string };

/** «$59» o «59 €» (sin decimales si no hace falta). */
export function money(cents: number, currency: string) {
  const n = cents / 100;
  const s = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",");
  return currency.toLowerCase() === "usd" ? `$${s}` : currency.toLowerCase() === "eur" ? `${s} €` : `${s} ${currency.toUpperCase()}`;
}

/** Los dos planes como dos tarjetas grandes para tocar (estilo consola). */
export default function PlanPicker({ plans, value, onChange }: { plans: PlanView[]; value: "mensual" | "anual"; onChange: (p: "mensual" | "anual") => void }) {
  const monthly = plans.find((p) => p.plan === "mensual");
  const yearly = plans.find((p) => p.plan === "anual");
  const saving = monthly && yearly ? monthly.amount * 12 - yearly.amount : 0;
  return (
    <div role="radiogroup" aria-label="Elige tu plan" className="grid gap-5 sm:grid-cols-2">
      {[monthly, yearly].filter((p): p is PlanView => !!p).map((p) => {
        const on = value === p.plan;
        return (
          <button
            key={p.plan}
            type="button"
            role="radio"
            aria-checked={on}
            data-on={on}
            onClick={() => onChange(p.plan)}
            className={`ps-sel ps-flat relative rounded-3xl p-5 text-left transition ${on ? "bg-[rgb(255,255,255)] text-[#0a0d1c]" : "bg-white/[.07] text-white ring-1 ring-white/15 hover:bg-white/[.11]"}`}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="text-[15px] font-semibold uppercase tracking-[.12em] opacity-70">{p.plan === "mensual" ? "Mensual" : "Anual"}</span>
              <span className={`grid h-6 w-6 place-items-center rounded-full text-[13px] ${on ? "bg-[#0a72ef] text-white" : "ring-2 ring-white/30"}`}>{on ? "✓" : ""}</span>
            </span>
            <span className="mt-2 block text-[34px] font-semibold leading-none tracking-[-0.03em]">
              {money(p.amount, p.currency)}
              <span className="text-[16px] font-medium opacity-60"> / {p.plan === "mensual" ? "mes" : "año"}</span>
            </span>
            <span className="mt-2 block text-[14px] opacity-70">
              {p.plan === "mensual" ? "Pagas cada mes. Cancelas cuando quieras." : saving > 0 ? `Un solo pago al año. Ahorras ${money(saving, p.currency)}.` : "Un solo pago al año."}
            </span>
            {p.plan === "anual" && saving > 0 && (
              <span className="absolute -top-2.5 right-4 rounded-full bg-[#0a72ef] px-3 py-0.5 text-[12px] font-bold uppercase tracking-[.1em] text-white">
                Ahorra {Math.round((saving / (monthly!.amount * 12)) * 100)} %
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
