"use client";

import { useState } from "react";
import Cromo, { RARITY } from "@/components/rewards/Cromo";
import { inputCls } from "@/components/ui/Modal";
import UploadButton from "@/components/ui/UploadButton";

/** Campos para configurar un cromo, con vista previa en directo. */
export default function CardFields({
  initial,
  fallbackImage,
  fallbackName,
  showActive = true,
  showAbility = true,
  compact = false,
}: {
  initial: {
    name?: string | null;
    ability?: string | null;
    image?: string | null;
    focus?: number | null;
    rarity?: string | null;
    active?: number | null;
  };
  fallbackImage?: string | null;
  fallbackName?: string;
  showActive?: boolean;
  showAbility?: boolean; // los cromos especiales no tienen curso, así que no se doran
  /** Versión pequeña para el editor del curso: todo en un vistazo. */
  compact?: boolean;
}) {
  const [name, setName] = useState(initial.name ?? "");
  const [ability, setAbility] = useState(initial.ability ?? "");
  const [image, setImage] = useState(initial.image ?? "");
  const [focus, setFocus] = useState(initial.focus ?? 75);
  const [rarity, setRarity] = useState(initial.rarity ?? "comun");
  const [active, setActive] = useState((initial.active ?? 1) === 1);
  const preview = image || fallbackImage || null;

  if (compact) {
    const field = "w-full rounded-[12px] bg-black/[.04] px-3 py-2 text-[14px] outline-none ring-1 ring-transparent transition focus:bg-white focus:ring-black/15";
    return (
      <div className="flex gap-4">
        <input type="hidden" name="card_image" value={image} />
        <input type="hidden" name="card_focus" value={focus} />
        <input type="hidden" name="card_active" value={active ? "on" : "off"} />
        <div className={`w-[92px] shrink-0 transition ${active ? "" : "opacity-40 grayscale"}`}>
          <Cromo size="sm" card={{ name: name || fallbackName || "Nombre", image: preview, focus, rarity }} />
        </div>
        <div className="grid min-w-0 flex-1 grid-cols-2 content-start gap-2">
          <input name="card_name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={fallbackName || "Nombre del personaje"} aria-label="Nombre del personaje" className={`${field} col-span-2`} />
          {showAbility && (
            <input name="card_ability" value={ability} maxLength={140} onChange={(e) => setAbility(e.target.value)} placeholder="Habilidad (se ve al subir a Oro)" aria-label="Habilidad especial" className={`${field} col-span-2`} />
          )}
          <select name="card_rarity" value={rarity} onChange={(e) => setRarity(e.target.value)} aria-label="Rareza" className={field}>
            {Object.entries(RARITY).map(([k, r]) => (
              <option key={k} value={k}>
                {"✦".repeat(r.gems)} {r.label}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-[12px] text-mute" title="Encuadre del personaje">
            ↔
            <input type="range" min={0} max={100} value={focus} onChange={(e) => setFocus(Number(e.target.value))} className="min-w-0 flex-1 accent-[#1d1d1f]" />
          </label>
          <div className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
            {showActive && (
              <label className="flex cursor-pointer items-center gap-2 font-medium">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-[#34c759]" />
                Da un personaje al terminarlo
              </label>
            )}
            <UploadButton kind="public" label={image ? "Otra imagen" : "Imagen propia"} onUploaded={(u) => setImage(u)} className="text-[13px] font-medium text-mute underline-offset-2 hover:text-ink hover:underline" />
            {image && (
              <button type="button" onClick={() => setImage("")} className="text-mute hover:text-badge">
                {fallbackImage ? "Usar la portada" : "Quitar"}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-5 rounded-xl border border-line bg-page/50 p-4">
      <input type="hidden" name="card_image" value={image} />
      <input type="hidden" name="card_focus" value={focus} />
      <input type="hidden" name="card_active" value={active ? "on" : "off"} />
      <div className="w-[130px] shrink-0">
        <div className={active ? "" : "opacity-40"}>
          <Cromo
            size="sm"
            card={{
              name: name || fallbackName || "Nombre",
              image: preview,
              focus,
              rarity,
            }}
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 text-sm">
        {showActive && (
          <label className="flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            Este curso da un personaje al terminarlo
          </label>
        )}
        <label className="flex flex-col gap-1 font-medium">
          Nombre del personaje
          <input
            name="card_name"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder={fallbackName || "Ej.: Doña Chona"}
            className={inputCls}
          />
        </label>
        {showAbility && (
          <label className="flex flex-col gap-1 font-medium">
            Habilidad especial
            <input
              name="card_ability"
              value={ability}
              maxLength={140}
              onChange={(e) => setAbility(e.target.value)}
              placeholder="Ej.: Cada lunes recarga +10 monedas de ganas."
              className={inputCls}
            />
            <span className="text-xs font-normal text-mute">
              Se descubre cuando el personaje sube a Oro (curso terminado y todos
              sus tests aprobados).
            </span>
          </label>
        )}
        <label className="flex flex-col gap-1 font-medium">
          Rareza
          <select
            name="card_rarity"
            value={rarity}
            onChange={(e) => setRarity(e.target.value)}
            className={inputCls}
          >
            {Object.entries(RARITY).map(([k, r]) => (
              <option key={k} value={k}>
                {"✦".repeat(r.gems)} {r.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 font-medium">
          Encuadre del personaje
          <input
            type="range"
            min={0}
            max={100}
            value={focus}
            onChange={(e) => setFocus(Number(e.target.value))}
          />
          <span className="flex justify-between text-xs font-normal text-mute">
            <span>← izquierda</span>
            <span>derecha →</span>
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <UploadButton
            kind="public"
            label={image ? "Cambiar imagen del personaje" : "Usar otra imagen"}
            onUploaded={(u) => setImage(u)}
          />
          {image && (
            <button
              type="button"
              onClick={() => setImage("")}
              className="text-mute hover:text-badge"
            >
              {fallbackImage ? "Usar la portada" : "Quitar imagen"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
