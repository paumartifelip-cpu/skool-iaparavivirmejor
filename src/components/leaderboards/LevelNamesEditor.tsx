"use client";

import { useState, useTransition } from "react";
import Modal, { btnGhost, btnPrimary, inputCls } from "@/components/Modal";
import { LEVEL_POINTS } from "@/lib/levels";
import { saveLevelNames } from "@/lib/client-actions";

export default function LevelNamesEditor({ names }: { names: string[] }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(names);
  const [pending, start] = useTransition();
  return (
    <>
      <button onClick={() => (setRows(names), setOpen(true))} className="text-[14px] text-mute hover:text-ink">
        ✎ Nombres de los niveles
      </button>
      {open && (
        <Modal title="Nombres de los niveles" onClose={() => setOpen(false)}>
          <div className="space-y-2">
            {rows.map((n, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="w-24 shrink-0 text-sm text-mute">
                  Nivel {i + 1} <span className="text-xs">({LEVEL_POINTS[i]} monedas)</span>
                </span>
                <input value={n} maxLength={40} onChange={(e) => setRows((r) => r.map((x, j) => (j === i ? e.target.value : x)))} className={inputCls} />
              </div>
            ))}
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button onClick={() => setOpen(false)} className={btnGhost}>
              Cancelar
            </button>
            <button disabled={pending} className={btnPrimary} onClick={() => start(async () => (await saveLevelNames(rows), setOpen(false)))}>
              Guardar
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
