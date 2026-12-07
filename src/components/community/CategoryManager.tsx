"use client";

import { useState, useTransition } from "react";
import Modal, { btnGhost, btnPrimary, inputCls } from "@/components/ui/Modal";
import { saveCategories } from "@/lib/core/client-actions";
import type { Category } from "@/lib/community/social";

type Row = { id?: string; name: string; emoji: string; admins_only: boolean };

export default function CategoryManager({ categories }: { categories: Category[] }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function openIt() {
    setRows(categories.map((c) => ({ id: c.id, name: c.name, emoji: c.emoji, admins_only: !!c.admins_only })));
    setError(null);
    setOpen(true);
  }
  const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) =>
    setRows((r) => {
      const j = i + d;
      if (j < 0 || j >= r.length) return r;
      const n = [...r];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  return (
    <>
      <button onClick={openIt} className="rounded-full px-3 py-2 text-[15px] text-mute hover:bg-white hover:text-ink" title="Editar categorías">
        ✎ Categorías
      </button>
      {open && (
        <Modal title="Categorías de la comunidad" onClose={() => setOpen(false)}>
          <p className="mb-4 text-sm text-mute">Ordénalas, cámbiales el nombre o el emoji. Las marcadas «solo admins» sirven para anuncios.</p>
          <div className="space-y-2">
            {rows.map((r, i) => (
              <div key={r.id ?? `new-${i}`} className="flex items-center gap-2">
                <div className="flex flex-col">
                  <button type="button" onClick={() => move(i, -1)} className="px-1 text-xs text-mute hover:text-ink" aria-label="Subir">▲</button>
                  <button type="button" onClick={() => move(i, 1)} className="px-1 text-xs text-mute hover:text-ink" aria-label="Bajar">▼</button>
                </div>
                <input value={r.emoji} onChange={(e) => set(i, { emoji: e.target.value })} className={`${inputCls} w-14 text-center`} maxLength={8} />
                <input value={r.name} onChange={(e) => set(i, { name: e.target.value })} className={inputCls} maxLength={40} placeholder="Nombre" />
                <label className="flex shrink-0 items-center gap-1 text-xs text-mute">
                  <input type="checkbox" checked={r.admins_only} onChange={(e) => set(i, { admins_only: e.target.checked })} />
                  solo admins
                </label>
                <button type="button" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} className="px-2 text-lg text-mute hover:text-badge" aria-label="Quitar">
                  ×
                </button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setRows((r) => [...r, { name: "", emoji: "💡", admins_only: false }])} className="mt-3 text-[15px] font-medium text-[#0071e3]">
            + Añadir categoría
          </button>
          {error && <p className="mt-3 text-sm text-badge">{error}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <button onClick={() => setOpen(false)} className={btnGhost}>Cancelar</button>
            <button
              disabled={pending}
              className={btnPrimary}
              onClick={() =>
                start(async () => {
                  try {
                    await saveCategories(rows);
                    setOpen(false);
                  } catch (e) {
                    setError((e as Error).message);
                  }
                })
              }
            >
              Guardar
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
