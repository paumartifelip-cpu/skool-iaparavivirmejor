"use client";

import { store } from "@/lib/core/store";
import Link from "next/link";
import { useEffect, useState } from "react";
import { finishCheckout, type FinishResult } from "@/lib/billing/billing-actions";
import { sounds } from "@/lib/core/fx";

/** «¡Pago recibido! Preparando tu cuenta…»: pregunta cada 2 segundos hasta que Stripe lo confirma (casi siempre a la primera). */
export default function Finish({ sessionId }: { sessionId: string }) {
  const [r, setR] = useState<FinishResult | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let stop = false;
    let n = 0;
    async function ask() {
      while (!stop && n < 20) {
        n++;
        setTries(n);
        const res = await finishCheckout(sessionId).catch(() => ({ wait: true }) as FinishResult);
        if (stop) return;
        if ("go" in res) {
          sounds.done();
          window.location.assign(res.go);
          return;
        }
        if (!("wait" in res)) {
          setR(res);
          return;
        }
        await new Promise((ok) => setTimeout(ok, 2000));
      }
      if (!stop) setR({ error: "slow" });
    }
    void ask();
    return () => {
      stop = true;
    };
  }, [sessionId]);

  const box = "mx-auto flex w-full max-w-[460px] flex-col items-center text-center";
  if (r && "login" in r)
    return (
      <div className={box}>
        <span className="grid h-24 w-24 place-items-center rounded-full bg-[linear-gradient(160deg,#34c759,#0a8f3c)] text-[44px]">✓</span>
        <h1 className="mt-7 text-[32px] font-semibold tracking-[-0.02em]">¡Pago recibido!</h1>
        <p className="mt-3 text-[17px] leading-snug text-[#4a5163]">
          Tu suscripción ya está activa. Entra con tu email y tu contraseña.
        </p>
        {r.email && <p className="mt-4 rounded-2xl bg-white px-4 py-3 text-[15px] text-[#4a5163] ring-1 ring-black/[.08]">Tu email: <b className="break-all text-[#14161f]">{r.email}</b></p>}
        <Link href="/login" onClick={() => store.set("login_email", r.email ?? "", "session")} className="ps-sel ps-big mt-7 w-full rounded-full bg-[#14161f] py-4 text-[18px] font-semibold text-white">
          Entrar ›
        </Link>
      </div>
    );
  if (r && "error" in r)
    return (
      <div className={box}>
        <span className="text-[56px]">⏳</span>
        <h1 className="mt-5 text-[28px] font-semibold tracking-[-0.02em]">{r.error === "slow" ? "Tu pago se está confirmando" : "Algo no ha ido bien"}</h1>
        <p className="mt-3 text-[17px] leading-snug text-[#4a5163]">
          {r.error === "slow"
            ? "A veces el banco tarda un poco. En cuanto esté, podrás entrar con tu email y la contraseña que has elegido. Si en 10 minutos no puedes, escríbele a Pau: tu pago no se pierde."
            : r.error}
        </p>
        <div className="mt-7 flex w-full flex-col gap-3">
          <button onClick={() => window.location.reload()} className="ps-sel ps-big w-full rounded-full bg-[#14161f] py-4 text-[17px] font-semibold text-white">
            Volver a comprobar
          </button>
          <Link href="/login" className="text-[15px] font-semibold text-[#0a72ef]">
            Ir a entrar
          </Link>
        </div>
      </div>
    );
  return (
    <div className={box} aria-live="polite">
      <span className="h-14 w-14 animate-spin rounded-full border-4 border-black/10 border-t-white" />
      <h1 className="mt-7 text-[30px] font-semibold tracking-[-0.02em]">¡Pago recibido!</h1>
      <p className="mt-3 text-[17px] text-[#4a5163]">Preparando tu cuenta…{tries > 3 ? " Un momento más." : ""}</p>
    </div>
  );
}
