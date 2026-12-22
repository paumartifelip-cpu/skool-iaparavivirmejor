"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { vmDuoAnswer, vmDuoInvite, vmDuoLeave } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import Bola from "@/components/ui/Bola";

type State =
  | { kind: "activa"; with: string; days: number; me: boolean; them: boolean }
  | { kind: "invitacion"; id: number; from: string }
  | { kind: "enviada"; to: string }
  | { kind: "nada" };

/** Racha compartida con un compañero de equipo. */
export default function VmDuo({ state, mates }: { state: State; mates: { id: string; name: string }[] }) {
  const router = useRouter();
  const [to, setTo] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      try {
        await fn();
        sounds.pop();
        router.refresh();
      } catch (e) {
        setMsg((e as Error).message);
      }
    });
  return (
    <section>
      <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Racha con un compañero</p>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-[16px]">
        {state.kind === "activa" && (
          <>
            <span className="flex items-center gap-1 text-[28px] font-light tabular-nums"><Bola name="o-racha" size={30} /> {state.days}</span>
            <span className="text-white/75">
              {state.days === 1 ? "día" : "días seguidos"} con {state.with}.{" "}
              {state.me && state.them ? "Hoy ya habéis jugado los dos." : !state.me ? "Hoy te falta jugar a ti." : `Hoy le falta jugar a ${state.with}.`}
            </span>
            <button type="button" disabled={pending} onClick={() => confirm("¿Dejar la racha compartida?") && run(() => vmDuoLeave())} className="text-[14px] text-white/45 underline max-sm:min-h-12 max-sm:px-2 max-sm:text-white/75">
              Dejarla
            </button>
          </>
        )}
        {state.kind === "invitacion" && (
          <>
            <span className="text-white/80">{state.from} quiere hacer racha contigo.</span>
            <button type="button" disabled={pending} onClick={() => run(() => vmDuoAnswer(state.id, true))} className="vm-white rounded-full px-5 py-2 text-[15px] font-semibold max-sm:min-h-12 max-sm:flex-1">
              Aceptar
            </button>
            <button type="button" disabled={pending} onClick={() => run(() => vmDuoAnswer(state.id, false))} className="rounded-full bg-white/10 px-5 py-2 text-[15px] max-sm:min-h-12 max-sm:flex-1">
              No, gracias
            </button>
          </>
        )}
        {state.kind === "enviada" && (
          <>
            <span className="text-white/75">Esperando a que {state.to} acepte.</span>
            <button type="button" disabled={pending} onClick={() => run(() => vmDuoLeave())} className="text-[14px] text-white/60 underline max-sm:min-h-12 max-sm:px-2 max-sm:text-white/75">
              Cancelar
            </button>
          </>
        )}
        {state.kind === "nada" &&
          (mates.length ? (
            <>
              <select value={to} onChange={(e) => setTo(e.target.value)} className="rounded-full bg-white/10 px-4 py-2.5 text-[15px] text-white max-sm:min-h-12 max-sm:w-full">
                <option value="">Elige un compañero…</option>
                {mates.map((m) => (
                  <option key={m.id} value={m.id} className="text-black">
                    {m.name}
                  </option>
                ))}
              </select>
              <button type="button" disabled={!to || pending} onClick={() => run(() => vmDuoInvite(to))} className="vm-white rounded-full px-5 py-2.5 text-[15px] font-semibold disabled:opacity-40 max-sm:min-h-12 max-sm:w-full">
                Invitar
              </button>
              <span className="text-[14px] text-white/50 max-sm:hidden">Sube cada día que juguéis los dos. Si uno falla, se rompe.</span>
            </>
          ) : (
            <span className="text-white/50">Aún no hay compañeros en tu equipo.</span>
          ))}
      </div>
      {msg && <p className="mt-2 text-[14px] text-[#ff8a80]">{msg}</p>}
    </section>
  );
}
