import "server-only";
import { cookies } from "next/headers";
import { cached } from "@/lib/core/memo";
import { db } from "@/lib/core/db";

/**
 * gratis.paumartifelip.com (Pau, 30-12-2026): una web aparte de la escuela, con cursos para principiantes. Se entra y se ve:
 * sin registro, sin email y sin contraseña. Los textos de las clases no van en el código (el repositorio es público): están en
 * app_meta, en «gratis_cursos» (se cambian con scripts/gratis.mjs); los vídeos, en YouTube, y las hojas, en Drive.
 */
export const GRATIS_URL = "https://gratis.paumartifelip.com";
export const KEY_COOKIE = "gratis_ver";

export type Archivo = { id: string; label: string; kind: string; download?: boolean };
export type Clase = { title: string; intro: string[]; steps: string[]; short?: string; safety?: string; help?: string[]; message?: string; video?: string; files: Archivo[] };
export type Curso = { slug: string; title: string; lead: string; cover?: string; lessons: Clase[] };
type Datos = { open: boolean; key: string; courses: Curso[] };

const load = () =>
  cached<Datos | null>("gratis", 60_000, async () => {
    const row = (await db.prepare("SELECT value FROM app_meta WHERE key = 'gratis_cursos'").get()) as { value: string } | undefined;
    return row ? (JSON.parse(row.value) as Datos) : null;
  });

/** Los cursos, o null si la web aún está cerrada y quien mira no tiene la llave de Pau. */
export async function cursos(): Promise<Curso[] | null> {
  const [data, jar] = await Promise.all([load(), cookies()]);
  if (!data) return null;
  return data.open || jar.get(KEY_COOKIE)?.value === data.key ? data.courses : null;
}

export const isKey = async (key: string) => (await load())?.key === key;

/** Solo los vídeos de YouTube: con los de Drive no hay miniatura y en muchos móviles no se ven. Sin él, la clase dice que llega pronto. */
export const isYouTube = (id?: string) => !!id && /^[\w-]{11}$/.test(id);
export const fileUrl = (f: Archivo) => (f.download ? `https://drive.google.com/uc?export=download&id=${f.id}` : `https://drive.google.com/file/d/${f.id}/view`);
