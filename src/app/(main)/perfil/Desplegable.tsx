"use client";

import { useState, type ReactNode } from "react";
import { Bolita, Chevron, ROW, Textos } from "./Piezas";

/** Una fila que se abre al tocarla y enseña lo de dentro debajo. */
export default function Desplegable({ icon, title, sub, children }: { icon: ReactNode; title: ReactNode; sub?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={`${ROW} hover:bg-black/[.02] active:bg-black/[.04]`}>
        <Bolita>{icon}</Bolita>
        <Textos title={title} sub={sub} />
        <Chevron open={open} />
      </button>
      {open && <div className="px-5 pb-5 max-sm:px-4">{children}</div>}
    </div>
  );
}
