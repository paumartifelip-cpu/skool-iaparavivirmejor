"use client";

import { useEffect } from "react";

export type SavedProfile = { email: string; name: string; avatar: string | null };
export const PROFILES_KEY = "iavm:perfiles";

/** Recuerda en este dispositivo quién ha entrado, para la pantalla de entrada (como los perfiles de una consola). */
export default function ProfileSaver({ email, name, avatar }: SavedProfile) {
  useEffect(() => {
    try {
      const list: SavedProfile[] = JSON.parse(localStorage.getItem(PROFILES_KEY) || "[]");
      const next = [{ email, name, avatar }, ...list.filter((p) => p.email !== email)].slice(0, 4);
      localStorage.setItem(PROFILES_KEY, JSON.stringify(next));
    } catch {}
  }, [email, name, avatar]);
  return null;
}
