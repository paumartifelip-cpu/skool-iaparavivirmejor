"use client";

import { useState, useTransition } from "react";
import { deleteSpecialCard, saveSpecialCard } from "@/lib/core/client-actions";
import CardFields from "@/components/rewards/CardFields";
import Cromo from "@/components/rewards/Cromo";
import Modal, { btnGhost, btnPrimary, inputCls } from "@/components/ui/Modal";
import { PlusIcon } from "@/components/ui/icons";

type Special = { id: string; name: string; description: string; image: string | null; focus: number; rarity: string; active: number };

export default function SpecialCards({ cards }: { cards: Special[] }) {
  const [editing, setEditing] = useState<Special | "new" | null>(null);
  const [, start] = useTransition();
  return (
    <>
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.id} className="group relative">
            <div className={c.active ? "" : "opacity-40"}>
              <Cromo size="sm" card={{ ...c, subtitle: c.active ? "Especial" : "Oculto" }} />
            </div>
            <div className="mt-2 flex gap-2 text-sm">
              <button onClick={() => setEditing(c)} className="font-medium underline">Editar</button>
              <button
                onClick={() => confirm(`¿Eliminar el personaje «${c.name}»? Se quitará también a quien lo tenga.`) && start(() => deleteSpecialCard(c.id))}
                className="text-badge"
              >
                Eliminar
              </button>
            </div>
          </div>
        ))}
        <button
          onClick={() => setEditing("new")}
          className="flex aspect-[5/7] flex-col items-center justify-center gap-2 rounded-[18px] border-2 border-dashed border-line text-mute hover:bg-white hover:text-ink"
        >
          <PlusIcon className="h-7 w-7" /> Nuevo personaje especial
        </button>
      </div>
      {editing && <SpecialForm card={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function SpecialForm({ card, onClose }: { card?: Special; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Modal title={card ? "Editar personaje especial" : "Nuevo personaje especial"} onClose={onClose} wide>
      <form
        action={(f) =>
          start(async () => {
            try {
              await saveSpecialCard(f);
              onClose();
            } catch (e) {
              setError((e as Error).message);
            }
          })
        }
        className="flex flex-col gap-4"
      >
        {card && <input type="hidden" name="id" value={card.id} />}
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          ¿Cómo se consigue? (lo verá el alumno)
          <input
            name="description"
            defaultValue={card?.description}
            maxLength={300}
            placeholder="Ej.: Ganador del reto «Anuncio con Higgsfield» de diciembre"
            className={inputCls}
          />
        </label>
        <CardFields initial={card ?? { rarity: "plata", focus: 50 }} fallbackName="Nombre del personaje" showActive={false} showAbility={false} />
        <input type="hidden" name="card_active" value="on" />
        <p className="text-sm text-mute">Sube una imagen para el personaje (vertical queda mejor; si es horizontal, ajusta el encuadre).</p>
        {error && <p className="text-sm text-badge">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnGhost}>Cancelar</button>
          <button disabled={pending} className={btnPrimary}>{pending ? "Guardando…" : "Guardar"}</button>
        </div>
      </form>
    </Modal>
  );
}
