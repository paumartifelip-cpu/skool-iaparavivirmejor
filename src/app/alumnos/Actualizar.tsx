"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { actualizarStripe } from "@/lib/alumnos/acciones";

const HORAS = 6;
const cuando = (iso: string) => new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** De cuándo son los datos. Stripe se vuelve a leer solo al entrar si tiene más de 6 horas; Skool, solo a mano. */
export default function Actualizar({ skoolAl, stripeAl }: { skoolAl: string; stripeAl: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [leyendo, start] = useTransition();
  const hecho = useRef(false);
  const leer = () => start(async () => setMsg(await actualizarStripe().catch(() => "No se ha podido actualizar. Prueba dentro de un rato.")));
  useEffect(() => {
    if (hecho.current || Date.now() - Date.parse(stripeAl) < HORAS * 36e5) return;
    hecho.current = true;
    leer();
  }, [stripeAl]);
  return (
    <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-1 px-4 pt-3 sm:px-7 text-[16px] text-[#5b6070]">
      <span suppressHydrationWarning>Stripe: {cuando(stripeAl)}</span>
      <span suppressHydrationWarning>Skool: {cuando(skoolAl)}</span>
      <button type="button" onClick={leer} disabled={leyendo} className="min-h-12 rounded-full bg-white px-5 font-semibold text-[#14161f] ring-1 ring-black/[.08] disabled:opacity-60">
        {leyendo ? "Leyendo Stripe…" : "Actualizar Stripe"}
      </button>
      {msg && <p role="status" className="w-full pb-1 text-[#14161f]">⚠ {msg}</p>}
    </div>
  );
}
