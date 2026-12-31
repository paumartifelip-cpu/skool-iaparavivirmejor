"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { TrioRow } from "@/lib/billing/trio";
import { openTrio, setTrioGroup } from "@/lib/billing/trio-actions";

const PLAN: Record<string, string> = { mensual: "Plan mensual", anual: "Plan anual" };
const btn = "min-h-12 rounded-full px-5 text-[16px] font-bold disabled:opacity-60";
const first = (n: string) => n.split(" ")[0];

const Who = ({ p }: { p: TrioRow }) => (
  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
    <b className="block text-[18px] leading-snug">{p.name}</b>
    <span className="block text-[16px] text-mute">{p.email}</span>
    <span className="block text-[16px] text-mute">{p.paga ? `✓ Pagado · ${PLAN[p.plan ?? ""] ?? "Plan"}` : "✕ Ya no está pagando"}</span>
  </span>
);

export default function Grupos({ list, code }: { list: TrioRow[]; code: string | null }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  // Grupo incompleto que Pau quiere abrir igualmente: se pregunta antes
  const [sure, setSure] = useState<string | null>(null);
  // Los que van pagando salen solos
  useEffect(() => {
    const t = setInterval(() => !document.hidden && router.refresh(), 15_000);
    return () => clearInterval(t);
  }, [router]);
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      setErr("");
      setSure(null);
      const r = await fn().catch(() => ({ actionError: "No se ha guardado. Prueba otra vez." }));
      if (r && typeof r === "object" && "actionError" in r) setErr(String(r.actionError));
    });

  const loose = list.filter((p) => !p.grupo && !p.dentro);
  const groups = [...new Set(list.map((p) => p.grupo).filter((g): g is string => !!g))].map((id) => ({ id, people: list.filter((p) => p.grupo === id) }));
  const open = groups.filter((g) => g.people.some((p) => !p.dentro));
  const done = groups.filter((g) => g.people.every((p) => p.dentro));
  const room = open.filter((g) => g.people.length < 3);

  return (
    <div className="space-y-8">
      <section className="rounded-[24px] bg-white p-5">
        <p className="text-[16px] text-mute">El cupón para pasar a cada grupo</p>
        {code ? (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <b className="text-[26px] tracking-[.04em] [overflow-wrap:anywhere]">{code}</b>
            <button type="button" onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true))} className={`${btn} bg-[#14161f] text-white`}>
              {copied ? "✓ Copiado" : "Copiar"}
            </button>
          </div>
        ) : (
          <b className="mt-1 block text-[18px]">Todavía no hay cupón.</b>
        )}
      </section>

      {err && <p role="alert" className="rounded-[20px] bg-[#fdecec] px-5 py-4 text-[16px] font-semibold text-[#b91c1c]">{err}</p>}

      <section>
        <h2 className="mb-3 text-[22px] font-extrabold">Han pagado y están sin grupo ({loose.length})</h2>
        {!loose.length && <p className="rounded-[24px] bg-white p-5 text-[17px]">Nadie por ahora. Cuando alguien pague con el cupón, saldrá aquí solo.</p>}
        <ul className="grid gap-3">
          {loose.map((p) => (
            <li key={p.id} className="rounded-[24px] bg-white p-5">
              <Who p={p} />
              <p className="mt-3 text-[16px] font-semibold">¿Con quién va?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {room.map((g) => (
                  <button key={g.id} type="button" disabled={busy} onClick={() => run(() => setTrioGroup(p.id, g.id))} className={`${btn} bg-black/[.06]`}>
                    Con {g.people.map((x) => first(x.name)).join(" y ")}
                  </button>
                ))}
                <button type="button" disabled={busy} onClick={() => run(() => setTrioGroup(p.id, "nuevo"))} className={`${btn} bg-[#14161f] text-white`}>
                  + Grupo nuevo
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {!!open.length && (
        <section>
          <h2 className="mb-3 text-[22px] font-extrabold">Grupos esperando ({open.length})</h2>
          <ul className="grid gap-3">
            {open.map((g) => {
              const paid = g.people.filter((p) => p.paga).length;
              const ready = paid >= 3;
              return (
                <li key={g.id} className="rounded-[24px] bg-white p-5">
                  <p className="text-[18px] font-extrabold">{ready ? "✓ Han pagado los tres" : `Han pagado ${paid} de 3`}</p>
                  <ul className="mt-2 divide-y divide-black/[.07]">
                    {g.people.map((p) => (
                      <li key={p.id} className="flex items-center gap-3 py-3">
                        <Who p={p} />
                        {p.dentro ? (
                          <span className="text-[16px] font-semibold">Ya dentro</span>
                        ) : (
                          <button type="button" disabled={busy} onClick={() => run(() => setTrioGroup(p.id, null))} className="min-h-12 shrink-0 px-2 text-[16px] font-semibold underline underline-offset-4">
                            Sacar
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                  {ready ? (
                    <button type="button" disabled={busy} onClick={() => run(() => openTrio(g.id, false))} className={`${btn} mt-2 w-full bg-[#1e7d3a] text-white`}>
                      {busy ? "Guardando…" : "Validar y dejar entrar a los tres"}
                    </button>
                  ) : sure === g.id ? (
                    <div className="mt-2 rounded-[18px] bg-[#fff4e5] p-4">
                      <p className="text-[16px] font-semibold">No han pagado los tres. ¿Dejas entrar igualmente a los que sí han pagado?</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" disabled={busy} onClick={() => run(() => openTrio(g.id, true))} className={`${btn} bg-[#14161f] text-white`}>Sí, que entren</button>
                        <button type="button" onClick={() => setSure(null)} className={`${btn} bg-black/[.06]`}>No, esperar</button>
                      </div>
                    </div>
                  ) : (
                    paid > 0 && (
                      <button type="button" onClick={() => setSure(g.id)} className="mt-1 min-h-12 text-[16px] font-semibold underline underline-offset-4">
                        Dejar entrar sin esperar
                      </button>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!!done.length && (
        <section>
          <h2 className="mb-3 text-[22px] font-extrabold">Ya dentro ({done.length})</h2>
          <ul className="divide-y divide-black/[.07] overflow-hidden rounded-[24px] bg-white">
            {done.map((g) => (
              <li key={g.id} className="px-5 py-4 text-[17px]">✓ {g.people.map((p) => p.name).join(", ")}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
