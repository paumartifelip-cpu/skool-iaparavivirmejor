"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { openPortal } from "@/lib/billing/billing-actions";
import type { TrioLeft } from "@/lib/billing/trio";
import { trioStatus } from "@/lib/billing/trio-actions";
import { logoutAction } from "@/lib/courses/actions";

const EVERY = 15_000;

/** Ha pagado con el 3x2 y falta algún compañero (o que Pau lo valide). Se abre sola en cuanto puede entrar. */
export default function Espera({ name, initial }: { name: string; initial: TrioLeft }) {
  const router = useRouter();
  const [left, setLeft] = useState(initial);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  useEffect(() => {
    const ask = async () => {
      if (document.hidden) return;
      const r = await trioStatus().catch(() => null);
      if (!r) return;
      if ("open" in r) router.replace("/inicio");
      else setLeft(r.left);
    };
    const tick = () => void ask();
    const t = setInterval(tick, EVERY);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router]);

  const checking = left === 0 || left === "revisando";
  const title =
    left === 0 ? "¡Ya habéis pagado los tres!"
    : left === "revisando" ? "Estamos comprobando tu grupo"
    : left === 1 ? "Todavía falta un compañero por pagar"
    : left === 2 ? "Todavía faltan tus otros dos compañeros por pagar"
    : "Todavía faltan compañeros por pagar";
  const paid = typeof left === "number" ? 3 - left : 1;
  return (
    <div className="mx-auto w-full max-w-[640px]">
      <section className="rounded-[28px] bg-white p-7 text-center max-sm:rounded-[24px] max-sm:p-5">
        <p className="text-[17px] font-semibold text-[#155c2c]">✓ Tu pago está hecho, {name.split(" ")[0]}</p>
        <h1 aria-live="polite" className="mt-2 text-[30px] font-extrabold leading-[1.12] tracking-[-0.02em] text-[#14161f] sm:text-[38px]">{title}</h1>
        {left !== "revisando" && (
          <ul className="mx-auto mt-6 grid max-w-[420px] grid-cols-3 gap-2">
            {["Tú", "Compañero", "Compañero"].map((who, i) => (
              <li key={i} className="flex flex-col items-center gap-1.5">
                <span aria-hidden className={`grid h-16 w-16 place-items-center rounded-full text-[28px] font-bold ${i < paid ? "bg-[#1e7d3a] text-white" : "border-[3px] border-dashed border-[#8e8e93] text-[#4a5163]"}`}>{i < paid ? "✓" : "…"}</span>
                <span className="text-[16px] font-semibold leading-tight">{who}</span>
                <span className="text-[16px] leading-tight text-[#4a5163]">{i < paid ? "Pagado" : "Falta"}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6 text-[18px] leading-snug text-ink">
          {checking
            ? "Pau lo revisa y os abre la escuela a los tres a la vez. Ya no tienes que hacer nada más."
            : "Con la promoción 3x2 venís 3 y pagáis 2. Por eso la escuela se abre cuando hayáis pagado los tres."}
        </p>
        <p className="mt-3 text-[17px] leading-snug text-[#4a5163]">
          {checking ? "" : "Tu plaza está guardada y no tienes que volver a pagar. Avisa a tus compañeros para que paguen con el mismo cupón. "}
          Cuando esté listo, esta página se abre sola y te mandamos un correo.
        </p>
      </section>
      {err && <p role="alert" className="mt-4 rounded-[20px] bg-[#fdecec] px-5 py-4 text-[16px] font-semibold text-[#b91c1c]">{err}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setErr("");
              const r = await openPortal();
              if ("url" in r) window.location.assign(r.url);
              else setErr(r.error);
            })
          }
          className="min-h-12 rounded-full px-5 text-[16px] font-semibold text-[#4a5163] hover:bg-black/[.04] disabled:opacity-60"
        >
          {pending ? "Abriendo…" : "Ver mi pago"}
        </button>
        <form action={logoutAction}>
          <button className="min-h-12 rounded-full px-5 text-[16px] font-semibold text-[#4a5163] hover:bg-black/[.04]">Cerrar sesión</button>
        </form>
      </div>
    </div>
  );
}
