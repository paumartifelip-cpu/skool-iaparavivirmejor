"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { keepSessionAlive } from "@/lib/auth/session-actions";

export type SavedProfile = { email: string; name: string; avatar: string | null };
export const PROFILES_KEY = "iavm:perfiles";
const RENEWED_KEY = "iavm:sesion-renovada";

/**
 * Recuerda en este dispositivo quién ha entrado, para la pantalla de entrada (como los perfiles de una consola).
 * Y una vez al día alarga la sesión: quien entra a menudo no vuelve a ver la pantalla de la contraseña.
 */
export default function ProfileSaver({ email, name, avatar }: SavedProfile) {
  // La página en la que está (con la lección elegida): si la sesión caduca, al volver a entrar vuelve aquí
  const path = usePathname();
  const query = useSearchParams().toString();
  useEffect(() => {
    const here = path + (query ? `?${query}` : "");
    if (here.length < 300) document.cookie = `volver=${encodeURIComponent(here)}; path=/; max-age=1209600; samesite=lax; secure`;
  }, [path, query]);

  useEffect(() => {
    try {
      const list: SavedProfile[] = JSON.parse(localStorage.getItem(PROFILES_KEY) || "[]");
      const next = [{ email, name, avatar }, ...list.filter((p) => p.email !== email)].slice(0, 4);
      localStorage.setItem(PROFILES_KEY, JSON.stringify(next));
    } catch {}
  }, [email, name, avatar]);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    try {
      if (localStorage.getItem(RENEWED_KEY) === today) return;
      localStorage.setItem(RENEWED_KEY, today);
    } catch {}
    keepSessionAlive().catch(() => {});
  }, []);

  // Su zona horaria, para que el servidor pinte fechas y horas como las verá (por ejemplo, la próxima clase)
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && !document.cookie.split("; ").includes(`tz=${encodeURIComponent(tz)}`))
        document.cookie = `tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax; secure`;
    } catch {}
  }, []);
  return null;
}
