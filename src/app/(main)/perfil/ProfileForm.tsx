"use client";

import { useEffect, useState, useTransition } from "react";
import Avatar from "@/components/ui/Avatar";
import { Plegable } from "@/components/game/Movil";
import MapClient from "@/components/map/MapClient";
import { btnPrimary, inputCls } from "@/components/ui/Modal";
import { useTeclado } from "@/components/ui/use-teclado";
import UploadButton from "@/components/ui/UploadButton";
import { showPhone } from "@/lib/community/phone";
import { useMobile } from "@/lib/core/use-mobile";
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
  // Móvil: el mapa sale al tocar su botón y, en cuanto cambias algo, «Guardar» se queda fijo a la vista
  const mobile = useMobile();
  const keyboard = useTeclado();
  const [map, setMap] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (window.location.hash !== "#ubicacion") return;
    const t = setTimeout(() => setMap(true), 0); // viene de «Ponme en el mapa»
    return () => clearTimeout(t);
  }, []);
  const place = (p: { lat: number; lng: number } | null) => {
    setPos(p);
    setDirty(true);
  };

  async function search() {
    if (!location.trim()) return;
    setSearching(true);
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(location)}`);
      const [hit] = (await r.json()) as { lat: string; lon: string }[];
      if (hit) {
        place({ lat: round(+hit.lat), lng: round(+hit.lon) });
        setMap(true);
      }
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
        setDirty(false);
        // En el móvil el aviso va flotando: se quita solo
        if (mobile) setTimeout(() => setMsg((m) => (m?.ok ? null : m)), 3500);
      } catch (e) {
        setMsg({ ok: false, text: (e as Error).message });
      }
    });
  }

  return (
    <div className="space-y-6 max-sm:-order-1 max-sm:space-y-4">
      <form
        action={submit}
        onInput={() => {
          setDirty(true);
          setMsg(null);
        }}
        className="space-y-5 rounded-2xl border border-line bg-white p-6 max-sm:flex max-sm:flex-col max-sm:gap-5 max-sm:space-y-0 max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:p-0"
      >
        <input type="hidden" name="avatar" value={avatar} />
        <input type="hidden" name="lat" value={pos?.lat ?? ""} />
        <input type="hidden" name="lng" value={pos?.lng ?? ""} />
        <div className="flex items-center gap-5">
          <Avatar user={{ name: name || "?", avatar: avatar || null }} size={88} link={false} />
          <div className="space-y-2">
            <UploadButton kind="public" label={avatar ? "Cambiar foto" : "Subir foto"} onUploaded={(url) => (setAvatar(url), setDirty(true))} />
            {avatar && (
              <button type="button" onClick={() => (setAvatar(""), setDirty(true))} className="block max-sm:min-h-12 text-sm text-mute hover:text-badge">
                Quitar foto
              </button>
            )}
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink-2">Nombre</span>
          <input name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} className={inputCls} />
        </label>
        <label className="block max-sm:order-1">
          <span className="mb-1 block text-sm font-medium text-ink-2">Sobre mí</span>
          <textarea name="bio" defaultValue={profile.bio ?? ""} maxLength={500} rows={3} className={inputCls} placeholder="A qué te dedicas, qué quieres conseguir con la IA…" />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink-2">Tu móvil (si quieres)</span>
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} className={inputCls} placeholder="612 345 678" />
          <span className="mt-1 block text-[13px] text-mute sm:hidden">Tus compañeros lo verán y podrán escribirte.</span>
          <span className="mt-1 block text-[13px] text-mute max-sm:hidden">
            Si lo pones, en tu ficha saldrá «Envíame un mensaje» y tus compañeros podrán escribirte por WhatsApp (verán tu número). Si lo dejas vacío, no sale nada.
          </span>
        </label>

        <div id="ubicacion" className="scroll-mt-24 space-y-2">
          <span className="block text-sm font-medium text-ink-2 sm:hidden">Tu ciudad (la ven todos: nunca tu calle)</span>
          <span className="block text-sm font-medium text-ink-2 max-sm:hidden">Tu ciudad (la ven todos en tu perfil y en el mapa: pon solo ciudad y país, nunca tu calle)</span>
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
          <button type="button" onClick={() => setMap((x) => !x)} aria-expanded={map} className="min-h-12 w-full rounded-full border border-line px-4 text-[15px] font-medium sm:hidden">
            {map ? "Esconder el mapa" : pos ? "Cambiar mi sitio en el mapa" : "Ponerme en el mapa"}
          </button>
          <div className={map ? "" : "max-sm:hidden"}>{(!mobile || map) && <MapClient onPick={(lat, lng) => place({ lat: round(lat), lng: round(lng) })} value={pos} height={300} />}</div>
          <div className={`flex items-center justify-between text-[13px] text-mute max-sm:gap-3 ${map ? "" : "max-sm:hidden"}`}>
            <span>{mobile ? (pos ? "Marcado ✓ Toca otro punto para moverlo." : "Toca tu ciudad en el mapa.") : pos ? "Marcado ✓ — haz clic en otro punto para moverlo." : "Haz clic en el mapa para marcar tu ciudad."}</span>
            {pos && (
              <button type="button" onClick={() => place(null)} className="hover:text-badge max-sm:min-h-12 max-sm:shrink-0 max-sm:font-semibold">
                Quitarme del mapa
              </button>
            )}
          </div>
        </div>

        <div
          style={mobile && dirty && keyboard ? { bottom: keyboard } : undefined}
          className={`flex items-center gap-4 max-sm:order-2 max-sm:flex-col-reverse max-sm:items-stretch max-sm:gap-2 ${
            dirty ? "max-sm:fixed max-sm:inset-x-0 max-sm:bottom-[calc(env(safe-area-inset-bottom)+57px)] max-sm:z-20 max-sm:border-t max-sm:border-black/[.06] max-sm:bg-white max-sm:px-4 max-sm:py-2" : ""
          }`}
        >
          <button disabled={pending} className={`${btnPrimary} max-sm:min-h-[50px] max-sm:w-full max-sm:bg-[#0071e3] max-sm:text-[17px]`}>
            {pending ? "Guardando…" : "Guardar perfil"}
          </button>
          {msg && (
            <span
              role="status"
              className={`text-[15px] ${msg.ok ? "text-[#16a34a]" : "text-badge"} ${msg.ok ? "max-sm:fixed max-sm:inset-x-4 max-sm:bottom-[calc(env(safe-area-inset-bottom)+70px)] max-sm:z-20 max-sm:rounded-full max-sm:bg-[#15803d] max-sm:py-3 max-sm:text-center max-sm:font-semibold max-sm:text-white" : "max-sm:text-center"}`}
            >
              {msg.text}
            </span>
          )}
        </div>
      </form>

      <div>
        <Plegable plain title={<span className="font-normal [font-size:17px]">Cambiar contraseña</span>}>
          <PasswordForm />
        </Plegable>
      </div>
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
      className="space-y-3 rounded-2xl border border-line bg-white p-6 max-sm:p-4"
    >
      <h2 className="text-lg font-bold max-sm:hidden">Cambiar contraseña</h2>
      <input type="password" name="current" required placeholder="Contraseña actual" autoComplete="current-password" className={inputCls} />
      <div className="grid gap-3 sm:grid-cols-2">
        <input type="password" name="next" required minLength={8} placeholder="Nueva (mín. 8 caracteres)" autoComplete="new-password" className={inputCls} />
        <input type="password" name="repeat" required minLength={8} placeholder="Repite la nueva" autoComplete="new-password" className={inputCls} />
      </div>
      <div className="flex items-center gap-4 max-sm:flex-wrap">
        <button disabled={pending} className={`${btnPrimary} max-sm:w-full`}>
          Cambiar
        </button>
        {msg && <span className={`text-[15px] ${msg.ok ? "text-[#16a34a]" : "text-badge"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}
