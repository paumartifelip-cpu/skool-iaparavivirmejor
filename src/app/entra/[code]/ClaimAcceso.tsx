"use client";

import { useActionState } from "react";
import { planDia } from "@/lib/billing/trial";
import { claimAcceso } from "@/lib/auth/invite-actions";

/** Ya tiene cuenta y toca un acceso con nombre: un botón y se le suman los días. */
export default function ClaimAcceso({ code, name, days, until }: { code: string; name: string; days: number; until: string | null }) {
  const [error, action, pending] = useActionState(claimAcceso, null);
  return (
    <form action={action} className="mx-auto flex w-full max-w-[420px] flex-col items-center text-center">
      <input type="hidden" name="code" value={code} />
      <span className="grid h-20 w-20 place-items-center rounded-full bg-white text-[38px] ring-1 ring-black/[.08]">🎁</span>
      <h1 className="mt-6 text-[30px] font-semibold leading-tight tracking-[-0.02em]">{name}, Pau te invita</h1>
      <p className="mt-3 text-[17px] leading-snug text-[#4a5163]">{until ? `Tu plan de Skool también vale aquí: está pagado hasta el ${planDia(until)}. No pagas nada ahora.` : `Tienes ${days === 1 ? "1 día más" : `${days} días más`} para entrar en la escuela, sin tarjeta.`} Conservas todo lo que has hecho: lecciones, monedas y colección.</p>
      <button disabled={pending} className="ps-sel ps-big mt-8 w-full rounded-full bg-[#ff6a1a] py-4 text-[18px] font-semibold text-white hover:bg-[#f25c0c] disabled:opacity-60">
        {pending ? "Activando…" : until ? "Activar mi plan" : "Activar mis días"}
      </button>
      {error && (
        <p role="alert" className="mt-4 rounded-[20px] bg-[#fdecec] px-5 py-4 text-[16px] font-semibold text-[#b91c1c]">
          {error}
        </p>
      )}
    </form>
  );
}
