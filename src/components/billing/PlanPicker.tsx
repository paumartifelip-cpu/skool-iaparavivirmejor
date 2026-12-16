"use client";

import { sounds } from "@/lib/core/fx";

export type PlanView = { plan: "mensual" | "anual"; amount: number; currency: string };

/** «$59» o «59 €» (sin decimales si no hace falta). */
export function money(cents: number, currency: string) {
  const n = cents / 100;
  const s = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",");
  return currency.toLowerCase() === "usd" ? `$${s}` : currency.toLowerCase() === "eur" ? `${s} €` : `${s} ${currency.toUpperCase()}`;
}

/** Los dos planes como dos tarjetas grandes para tocar (estilo consola). `compact`: una al lado de la otra también en el móvil. */
export default function PlanPicker({
  plans,
  value,
  onChange,
  compact = false,
}: {
  plans: PlanView[];
  value: "mensual" | "anual";
  onChange: (p: "mensual" | "anual") => void;
  compact?: boolean;
}) {
  const monthly = plans.find((p) => p.plan === "mensual");
  const yearly = plans.find((p) => p.plan === "anual");
  const saving = monthly && yearly ? monthly.amount * 12 - yearly.amount : 0;
  return (
    <div role="radiogroup" aria-label="Elige tu plan" className={`grid ${compact ? "grid-cols-2 gap-3 sm:gap-4" : "gap-5 sm:grid-cols-2"}`}>
      {[monthly, yearly]
        .filter((p): p is PlanView => !!p)
        .map((p) => {
          const on = value === p.plan;
          return (
            <div key={p.plan} data-on={on} className={`plan-card grid ${p.plan === "mensual" ? "origin-right" : "origin-left"}`}>
              <button
                type="button"
                role="radio"
                aria-checked={on}
                data-on={on}
                onClick={() => {
                  if (!on) sounds.select();
                  onChange(p.plan);
                }}
                className={`ps-sel ps-flat relative rounded-3xl ${compact ? "px-4 py-4" : "p-5"} text-left transition ${on ? "bg-[rgb(255,255,255)] text-[#0a0d1c]" : "bg-white/[.07] text-white ring-1 ring-white/15 hover:bg-white/[.11]"}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className={`text-[15px] font-semibold opacity-70 ${compact ? "" : "uppercase tracking-[.12em]"}`}>
                    {p.plan === "mensual" ? "Mensual" : "Anual"}
                  </span>
                  <span
                    key={String(on)}
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[13px] ${on ? "plan-pop bg-[#0a72ef] text-white" : "ring-2 ring-white/30"}`}
                  >
                    {on ? "✓" : ""}
                  </span>
                </span>
                <span className={`mt-2 block ${compact ? "text-[30px]" : "text-[34px]"} font-semibold leading-none tracking-[-0.03em]`}>
                  {money(p.amount, p.currency)}
                  <span className="text-[16px] font-medium opacity-60"> / {p.plan === "mensual" ? "mes" : "año"}</span>
                </span>
                <span className={`mt-2 block opacity-70 ${compact ? "text-[13px] tracking-[-0.01em]" : "text-[14px]"}`}>
                  {compact
                    ? p.plan === "mensual"
                      ? "Sin permanencia"
                      : saving > 0
                        ? `Ahorras ${money(saving, p.currency)}`
                        : "Un solo pago"
                    : p.plan === "mensual"
                      ? "Pagas cada mes. Cancelas cuando quieras."
                      : saving > 0
                        ? `Un solo pago al año. Ahorras ${money(saving, p.currency)}.`
                        : "Un solo pago al año."}
                </span>
                {p.plan === "anual" && saving > 0 && (
                  <span
                    className={`absolute -top-3 right-3 whitespace-nowrap rounded-full bg-[#0a72ef] py-0.5 text-[12px] font-bold text-white ${compact ? "px-2.5" : "px-3 uppercase tracking-[.1em]"}`}
                  >
                    Ahorra {Math.round((saving / (monthly!.amount * 12)) * 100)} %
                  </span>
                )}
              </button>
            </div>
          );
        })}
    </div>
  );
}
