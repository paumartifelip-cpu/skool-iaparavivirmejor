"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import Avatar from "@/components/ui/Avatar";
import MapClient from "@/components/map/MapClient";
import { useTeclado } from "@/components/ui/use-teclado";
import UploadButton from "@/components/ui/UploadButton";
import { showPhone } from "@/lib/community/phone";
import { useMobile } from "@/lib/core/use-mobile";
import { changePassword, updateProfile } from "@/lib/core/client-actions";
import { CARD, FIELD, H2, ICONS, LABEL, PRIMARY, SECOND } from "./Piezas";
import { onForm } from "@/lib/core/on-form";

type Profile = { name: string; bio: string | null; avatar: string | null; location: string | null; lat: number | null; lng: number | null; phone: string | null };

const round = (n: number) => Math.round(n * 100) / 100; // ~1 km: ubicación aproximada

/** Tu foto, tus datos y tu ciudad: tres tarjetas blancas y un solo botón naranja para guardarlo todo. */
export default function ProfileForm({ profile, userId }: { profile: Profile; userId: string }) {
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
      } else setMsg({ ok: false, text: "No encontré ese lugar. Prueba con «Ciudad, País» o toca el mapa." });
    } catch {
      setMsg({ ok: false, text: "No se pudo buscar ahora. Toca el mapa para marcar tu sitio." });
    } finally {
      setSearching(false);
    }
  }

  function submit(form: FormData) {
    setMsg(null);
    start(async () => {
      try {
        await updateProfile(form);
        setMsg({ ok: true, text: "Perfil guardado" });
        setDirty(false);
        // En el móvil el aviso va flotando: se quita solo
        if (mobile) setTimeout(() => setMsg((m) => (m?.ok ? null : m)), 3500);
      } catch (e) {
        setMsg({ ok: false, text: (e as Error).message });
      }
    });
  }

  return (
    <form
      onSubmit={onForm(submit)}
      onInput={() => {
        setDirty(true);
        setMsg(null);
      }}
      className="min-w-0 space-y-6 max-sm:space-y-4"
    >
      <input type="hidden" name="avatar" value={avatar} />
      <input type="hidden" name="lat" value={pos?.lat ?? ""} />
      <input type="hidden" name="lng" value={pos?.lng ?? ""} />

      {/* Tu foto y cómo te ven los demás */}
      <section className={`${CARD} flex items-center gap-5 max-sm:flex-col max-sm:text-center`}>
        <Avatar user={{ name: name || "?", avatar: avatar || null }} size={96} link={false} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[24px] font-bold leading-tight tracking-[-0.02em] text-ink">{name || "Tu nombre"}</p>
          <Link prefetch={false} href={`/members/${userId}`} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-[16px] font-semibold text-[#c2410c] hover:underline">
            {ICONS.ojo}
            Ver cómo me ven los demás
          </Link>
          <div className="mt-2 flex flex-wrap gap-2 max-sm:justify-center">
            <UploadButton kind="public" maxSide={512} label={avatar ? "Cambiar foto" : "Subir foto"} className={SECOND} onUploaded={(url) => (setAvatar(url), setDirty(true))} />
            {avatar && (
              <button type="button" onClick={() => (setAvatar(""), setDirty(true))} className="inline-flex min-h-12 items-center rounded-full px-4 text-[16px] font-semibold text-[#8e8e93] hover:bg-[#f2f2f6]">
                Quitar foto
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Tus datos */}
      <section className={`${CARD} space-y-5`}>
        <h2 className={H2}>Tus datos</h2>
        <label className="block">
          <span className={LABEL}>Nombre</span>
          <input name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="name" className={FIELD} />
        </label>
        <label className="block">
          <span className={LABEL}>Sobre mí</span>
          <textarea name="bio" defaultValue={profile.bio ?? ""} maxLength={500} rows={3} className={`${FIELD} resize-none`} placeholder="A qué te dedicas, qué quieres conseguir con la IA…" />
        </label>
        <label className="block">
          <span className={LABEL}>Tu móvil (si quieres)</span>
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} className={FIELD} placeholder="612 345 678" />
          <span className="mt-1.5 block text-[15px] leading-snug text-[#8e8e93]">
            Si lo pones, tus compañeros verán «Envíame un mensaje» en tu ficha y podrán escribirte por WhatsApp. Si lo dejas vacío, no sale nada.
          </span>
        </label>
      </section>

      {/* Tu ciudad y el mapa */}
      <section id="ubicacion" className={`${CARD} scroll-mt-24 space-y-3`}>
        <div>
          <h2 className={H2}>Tu ciudad</h2>
          <p className="mt-1 text-[15px] leading-snug text-[#8e8e93]">La ven todos en tu perfil y en el mapa. Pon solo ciudad y país, nunca tu calle.</p>
        </div>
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
            aria-label="Tu ciudad"
            className={FIELD}
            placeholder="Barcelona, España"
          />
          <button type="button" onClick={search} disabled={searching} className={`${SECOND} min-h-[52px] shrink-0`}>
            {searching ? "…" : "Buscar"}
          </button>
        </div>
        <button type="button" onClick={() => setMap((x) => !x)} aria-expanded={map} className={`${SECOND} w-full sm:hidden`}>
          {map ? "Esconder el mapa" : pos ? "Cambiar mi sitio en el mapa" : "Ponerme en el mapa"}
        </button>
        <div className={`overflow-hidden rounded-[20px] ${map ? "" : "max-sm:hidden"}`}>
          {(!mobile || map) && <MapClient onPick={(lat, lng) => place({ lat: round(lat), lng: round(lng) })} value={pos} height={280} />}
        </div>
        <div className={`flex items-center justify-between gap-3 text-[15px] text-[#8e8e93] ${map ? "" : "max-sm:hidden"}`}>
          <span>{pos ? (mobile ? "Marcado. Toca otro punto para moverlo." : "Marcado. Haz clic en otro punto para moverlo.") : mobile ? "Toca tu ciudad en el mapa." : "Haz clic en el mapa para marcar tu ciudad."}</span>
          {pos && (
            <button type="button" onClick={() => place(null)} className="inline-flex min-h-11 shrink-0 items-center rounded-full px-3 font-semibold text-ink-2 hover:bg-[#f2f2f6]">
              Quitarme del mapa
            </button>
          )}
        </div>
      </section>

      {/* Guardar: en el móvil, en cuanto cambias algo, se queda fijo abajo */}
      <div
        style={mobile && dirty && keyboard ? { bottom: keyboard } : undefined}
        className={`flex items-center gap-4 max-sm:flex-col-reverse max-sm:items-stretch max-sm:gap-2 ${
          dirty ? "max-sm:fixed max-sm:inset-x-0 max-sm:bottom-[calc(env(safe-area-inset-bottom)+57px)] max-sm:z-20 max-sm:bg-[#f2f2f6] max-sm:px-4 max-sm:py-2" : ""
        }`}
      >
        <button disabled={pending} className={`${PRIMARY} sm:min-w-[14rem] max-sm:w-full`}>
          {pending ? "Guardando…" : "Guardar cambios"}
        </button>
        {msg && (
          <span
            role="status"
            className={`text-[16px] font-semibold ${msg.ok ? "text-[#15803d]" : "text-[#b91c1c]"} ${msg.ok ? "max-sm:fixed max-sm:inset-x-4 max-sm:bottom-[calc(env(safe-area-inset-bottom)+70px)] max-sm:z-20 max-sm:rounded-full max-sm:bg-[#15803d] max-sm:py-3 max-sm:text-center max-sm:text-white" : "max-sm:text-center"}`}
          >
            {msg.text}
          </span>
        )}
      </div>
    </form>
  );
}

/** Cambiar la contraseña: va dentro de su fila de la lista «Avisos y seguridad». */
export function PasswordForm() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  // Al cambiarla se vacían las casillas (formulario nuevo); si hay un error, se queda lo escrito
  const [version, setVersion] = useState(0);
  return (
    <form
      key={version}
      onSubmit={onForm((f) =>
        start(async () => {
          setMsg(null);
          if (f.get("next") !== f.get("repeat")) return setMsg({ ok: false, text: "Las contraseñas nuevas no coinciden." });
          try {
            setMsg({ ok: true, text: await changePassword(String(f.get("current")), String(f.get("next"))) });
            setVersion((n) => n + 1);
          } catch (e) {
            setMsg({ ok: false, text: (e as Error).message });
          }
        }),
      )}
      className="space-y-3"
    >
      <input type="password" name="current" required placeholder="Contraseña actual" aria-label="Contraseña actual" autoComplete="current-password" className={FIELD} />
      <input type="password" name="next" required minLength={8} placeholder="Nueva (mínimo 8 letras o números)" aria-label="Contraseña nueva" autoComplete="new-password" className={FIELD} />
      <input type="password" name="repeat" required minLength={8} placeholder="Repite la nueva" aria-label="Repite la contraseña nueva" autoComplete="new-password" className={FIELD} />
      <button disabled={pending} className={`${PRIMARY} w-full`}>
        {pending ? "Cambiando…" : "Cambiar contraseña"}
      </button>
      {msg && <p className={`text-[16px] font-semibold ${msg.ok ? "text-[#15803d]" : "text-[#b91c1c]"}`}>{msg.text}</p>}
    </form>
  );
}
