"use client";

import { useState } from "react";
import Cromo, { RARITY } from "./Cromo";
import { inputCls } from "./Modal";
import UploadButton from "./UploadButton";

/** Campos para configurar un cromo, con vista previa en directo. */
export default function CardFields({
  initial,
  fallbackImage,
  fallbackName,
  showActive = true,
  showAbility = true,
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
}) {
  const [name, setName] = useState(initial.name ?? "");
  const [ability, setAbility] = useState(initial.ability ?? "");
  const [image, setImage] = useState(initial.image ?? "");
  const [focus, setFocus] = useState(initial.focus ?? 75);
  const [rarity, setRarity] = useState(initial.rarity ?? "comun");
  const [active, setActive] = useState((initial.active ?? 1) === 1);
  const preview = image || fallbackImage || null;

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
            Este curso da un cromo al terminarlo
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
              Se descubre cuando el cromo se vuelve holográfico (curso terminado y todos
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
            label={image ? "Cambiar imagen del cromo" : "Usar otra imagen"}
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
