"use client";

import { useState, useTransition } from "react";
import { validatePrize } from "@/lib/ruleta/validar-actions";

export type Won = { id: string; name: string; email: string; skool: boolean; day: number; prize: string; big: boolean; code: string | null; ok: boolean };

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const Who = ({ w }: { w: Won }) => (
  <>
    <b className="block text-[18px] leading-snug">{w.name}</b>
    <span className="block text-[16px] text-mute">{w.email}</span>
    <span className="block text-[16px] text-mute">{w.skool ? "Dice que es de Skool" : "Gente nueva"} · regalo del {w.day}</span>
  </>
);

/** Un premio gordo: su número y el botón de validar. */
function Big({ w }: { w: Won }) {
  const [busy, start] = useTransition();
  const [bad, setBad] = useState(false);
  const mark = (yes: boolean) =>
    start(async () => {
      setBad(false);
      await validatePrize(w.id, yes).catch(() => setBad(true));
    });
  return (
    <li className="rounded-[24px] bg-white p-5 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-[#f7d150] px-3.5 py-1 text-[16px] font-bold text-[#14161f]">★ {w.prize}</span>
        <span className="text-[16px] font-bold">{w.ok ? "✓ Validado" : "Sin validar"}</span>
      </div>
      <p className="mt-3 text-[32px] font-black leading-none tracking-[.06em] tabular-nums">{w.code ?? "Sin número"}</p>
      <div className="mt-3"><Who w={w} /></div>
      {w.code && (
        <button type="button" disabled={busy} onClick={() => mark(!w.ok)} className={`mt-4 min-h-12 w-full rounded-full px-5 text-[17px] font-bold disabled:opacity-60 sm:w-auto ${w.ok ? "bg-black/[.06] text-[#14161f]" : "bg-[#14161f] text-white"}`}>
          {busy ? "Guardando…" : w.ok ? "Quitar la validación" : "Validar premio"}
        </button>
      )}
      {bad && <p role="alert" className="mt-2 text-[16px] font-semibold text-[#b91c1c]">No se ha guardado. Prueba otra vez.</p>}
    </li>
  );
}

/** La lista de Pau: busca por número, nombre, email o premio. Los premios gordos, arriba. */
export default function Lista({ list }: { list: Won[] }) {
  const [text, setText] = useState("");
  const q = plain(text.trim());
  const digits = q.replace(/\s/g, "");
  const found = q ? list.filter((w) => plain(`${w.name} ${w.email} ${w.prize}`).includes(q) || (/^\d+$/.test(digits) && w.code?.includes(digits))) : list;
  const bigs = found.filter((w) => w.big);
  const rest = found.filter((w) => !w.big);
  return (
    <>
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} aria-label="Buscar" placeholder="Número, nombre o email" className="mb-6 min-h-[54px] w-full rounded-full bg-white px-6 text-[17px] text-[#14161f] outline-none focus:ring-4 focus:ring-[#f7d150]" />
      {!found.length && <p className="rounded-[24px] bg-white p-6 text-[17px]">{q ? "No hay nada con eso. Si buscas un número de premio, ese número no existe." : "Todavía no ha abierto nadie ningún regalo."}</p>}
      {!!bigs.length && (
        <section className="mb-8">
          <h2 className="mb-3 text-[22px] font-extrabold">Premios grandes ({bigs.length})</h2>
          <ul className="grid gap-3">{bigs.map((w) => <Big key={w.id} w={w} />)}</ul>
        </section>
      )}
      {!!rest.length && (
        <section>
          <h2 className="mb-3 text-[22px] font-extrabold">Los demás regalos ({rest.length})</h2>
          <ul className="divide-y divide-black/[.07] overflow-hidden rounded-[24px] bg-white">
            {rest.map((w) => (
              <li key={w.id} className="px-5 py-4 [overflow-wrap:anywhere]">
                <Who w={w} />
                <span className="mt-1 block text-[17px] font-semibold">{w.prize}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
