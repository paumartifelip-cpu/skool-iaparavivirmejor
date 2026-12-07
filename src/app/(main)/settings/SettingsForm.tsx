"use client";

import { useState, useTransition } from "react";
import { updateCommunity } from "@/lib/core/client-actions";
import type { Community } from "@/lib/courses/queries";
import { btnPrimary, inputCls } from "@/components/ui/Modal";
import UploadButton from "@/components/ui/UploadButton";

export default function SettingsForm({ community }: { community: Community }) {
  const [avatar, setAvatar] = useState(community.avatar ?? "");
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  return (
    <form
      action={(f) => start(async () => { await updateCommunity(f); setSaved(true); })}
      className="flex flex-col gap-4"
      onChange={() => setSaved(false)}
    >
      <input type="hidden" name="avatar" value={avatar} />
      <div className="flex items-center gap-4">
        {avatar && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatar} alt="" className="h-16 w-16 rounded-xl object-cover" />
        )}
        <UploadButton kind="public" label="Cambiar logo" onUploaded={(u) => { setAvatar(u); setSaved(false); }} />
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Nombre
        <input name="name" defaultValue={community.name} maxLength={120} className={inputCls} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Descripción
        <textarea name="description" rows={4} defaultValue={community.description ?? ""} className={inputCls} />
      </label>
      <div className="flex items-center gap-3">
        <button disabled={pending} className={btnPrimary}>{pending ? "Guardando…" : "Guardar"}</button>
        {saved && <span className="text-sm text-brand">Guardado ✓</span>}
      </div>
    </form>
  );
}
