"use client";

import { useState, useTransition } from "react";
import Avatar from "@/components/ui/Avatar";
import MapClient from "@/components/map/MapClient";
import { btnPrimary, inputCls } from "@/components/ui/Modal";
import UploadButton from "@/components/ui/UploadButton";
import { showPhone } from "@/lib/community/phone";
import { changePassword, updateProfile } from "@/lib/core/client-actions";

type Profile = { name: string; bio: string | null; avatar: string | null; location: string | null; lat: number | null; lng: number | null; phone: string | null };

const round = (n: number) => Math.round(n * 100) / 100; // ~1 km: ubicación aproximada

export default function ProfileForm({ profile }: { profile: Profile }) {
  const [avatar, setAvatar] = useState(profile.avatar ?? "");
  const [name, setName] = useState(profile.name);
  const [location, setLocation] = useState(profile.location ?? "");
  const [phone, setPhone] = useState(showPhone(profile.phone));
  const [pos, setPos] = useState(profile.lat !== null && profile.lng !== null ? { lat: profile.lat, lng: profile.lng } : null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [searching, setSearching] = useState(false);
  const [pending, start] = useTransition();

  async function search() {
    if (!location.trim()) return;
    setSearching(true);
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(location)}`);
      const [hit] = (await r.json()) as { lat: string; lon: string }[];
      if (hit) setPos({ lat: round(+hit.lat), lng: round(+hit.lon) });
      else setMsg({ ok: false, text: "No encontré ese lugar. Prueba con «Ciudad, País» o haz clic en el mapa." });
    } catch {
      setMsg({ ok: false, text: "No se pudo buscar ahora. Haz clic en el mapa para marcar tu sitio." });
    } finally {
      setSearching(false);
    }
  }

  function submit(form: FormData) {
    setMsg(null);
    start(async () => {
      try {
        await updateProfile(form);
        setMsg({ ok: true, text: "Perfil guardado ✓" });
      } catch (e) {
        setMsg({ ok: false, text: (e as Error).message });
      }
    });
  }

  return (
    <div className="space-y-6">
      <form action={submit} className="space-y-5 rounded-2xl border border-line bg-white p-6">
        <input type="hidden" name="avatar" value={avatar} />
        <input type="hidden" name="lat" value={pos?.lat ?? ""} />
        <input type="hidden" name="lng" value={pos?.lng ?? ""} />
        <div className="flex items-center gap-5">
          <Avatar user={{ name: name || "?", avatar: avatar || null }} size={88} link={false} />
          <div className="space-y-2">
            <UploadButton kind="public" label={avatar ? "Cambiar foto" : "Subir foto"} onUploaded={(url) => setAvatar(url)} />
            {avatar && (
              <button type="button" onClick={() => setAvatar("")} className="block text-sm text-mute hover:text-badge">
                Quitar foto
              </button>
            )}
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink-2">Nombre</span>
          <input name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} className={inputCls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink-2">Sobre mí</span>
          <textarea name="bio" defaultValue={profile.bio ?? ""} maxLength={500} rows={3} className={inputCls} placeholder="A qué te dedicas, qué quieres conseguir con la IA…" />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink-2">Tu móvil (si quieres)</span>
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} className={inputCls} placeholder="612 345 678" />
          <span className="mt-1 block text-[13px] text-mute">
            Si lo pones, en tu ficha saldrá «Envíame un mensaje» y tus compañeros podrán escribirte por WhatsApp (verán tu número). Si lo dejas vacío, no sale nada.
          </span>
        </label>

        <div id="ubicacion" className="scroll-mt-24 space-y-2">
          <span className="block text-sm font-medium text-ink-2">Tu ciudad (la ven todos en tu perfil y en el mapa: pon solo ciudad y país, nunca tu calle)</span>
          <div className="flex gap-2">
            <input
              name="location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void search();
                }
              }}
              maxLength={120}
              className={inputCls}
              placeholder="Barcelona, España"
            />
            <button type="button" onClick={search} disabled={searching} className="shrink-0 rounded-full border border-line px-4 text-[15px] hover:bg-page">
              {searching ? "…" : "Buscar"}
            </button>
          </div>
          <MapClient onPick={(lat, lng) => setPos({ lat: round(lat), lng: round(lng) })} value={pos} height={300} />
          <div className="flex items-center justify-between text-[13px] text-mute">
            <span>{pos ? "Marcado ✓ — haz clic en otro punto para moverlo." : "Haz clic en el mapa para marcar tu ciudad."}</span>
            {pos && (
              <button type="button" onClick={() => setPos(null)} className="hover:text-badge">
                Quitarme del mapa
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button disabled={pending} className={btnPrimary}>
            {pending ? "Guardando…" : "Guardar perfil"}
          </button>
          {msg && <span className={`text-[15px] ${msg.ok ? "text-[#16a34a]" : "text-badge"}`}>{msg.text}</span>}
        </div>
      </form>

      <PasswordForm />
    </div>
  );
}

function PasswordForm() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      action={(f) =>
        start(async () => {
          setMsg(null);
          if (f.get("next") !== f.get("repeat")) return setMsg({ ok: false, text: "Las contraseñas nuevas no coinciden." });
          try {
            setMsg({ ok: true, text: await changePassword(String(f.get("current")), String(f.get("next"))) });
          } catch (e) {
            setMsg({ ok: false, text: (e as Error).message });
          }
        })
      }
      className="space-y-3 rounded-2xl border border-line bg-white p-6"
    >
      <h2 className="text-lg font-bold">Cambiar contraseña</h2>
      <input type="password" name="current" required placeholder="Contraseña actual" autoComplete="current-password" className={inputCls} />
      <div className="grid gap-3 sm:grid-cols-2">
        <input type="password" name="next" required minLength={8} placeholder="Nueva (mín. 8 caracteres)" autoComplete="new-password" className={inputCls} />
        <input type="password" name="repeat" required minLength={8} placeholder="Repite la nueva" autoComplete="new-password" className={inputCls} />
      </div>
      <div className="flex items-center gap-4">
        <button disabled={pending} className={btnPrimary}>
          Cambiar
        </button>
        {msg && <span className={`text-[15px] ${msg.ok ? "text-[#16a34a]" : "text-badge"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}
