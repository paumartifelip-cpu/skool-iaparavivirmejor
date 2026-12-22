import "server-only";
import { db } from "@/lib/core/db";
import type { Rarity } from "@/lib/core/seed-data";

export type { Rarity };

export type Card = {
  id: string;
  course_id: string | null;
  course_title: string | null;
  name: string;
  description: string;
  ability: string; // habilidad especial: se descubre cuando el cromo se vuelve holográfico
  image: string | null; // imagen propia del cromo o, si no, la portada del curso
  focus: number;
  rarity: Rarity;
  active: number;
  number: number; // número dentro del álbum (#01, #02…)
  shelf: string | null; // estantería del curso = familia del cromo en el juego
};

export type AlbumCard = Card & {
  unlocked_id: string | null; // id del cromo conseguido (sirve para compartir y para el certificado)
  unlocked_at: string | null;
  earned_at: string | null; // cuándo acabó el curso (su certificado); null si lo compró sin acabarlo
  holo_at: string | null; // cromo holográfico: terminó el curso y aprobó todos sus tests
  level: number | null; // nivel del cromo (1–5) si lo tiene
  copies: number | null; // copias guardadas para subirlo de nivel
  total: number; // lecciones publicadas del curso
  done: number; // lecciones completadas por el usuario
};

const CARD_SELECT = `
  k.id, k.course_id, c.title AS course_title, k.name, k.description, k.ability,
  COALESCE(k.image, c.cover) AS image, k.focus, k.rarity, k.active, c.shelf AS shelf`;

export const CARD_ORDER = `ORDER BY (k.course_id IS NULL), COALESCE(c.position, k.position), k.created_at`;

function numbered<T extends Omit<Card, "number">>(rows: T[]): (T & { number: number })[] {
  return rows.map((r, i) => ({ ...r, number: i + 1 }));
}

/** El álbum: los personajes de los cursos (y el de temporada) con el estado del usuario. Los del juego van aparte (Mis personajes). */
export async function getAlbum(userId: string): Promise<AlbumCard[]> {
  const rows = await db
      .prepare(
        `SELECT ${CARD_SELECT}, u.id AS unlocked_id, u.unlocked_at, u.earned_at, u.holo_at, u.level, u.copies,
         (SELECT COUNT(*) FROM lessons l WHERE l.course_id = k.course_id AND l.published = 1) AS total,
         (SELECT COUNT(*) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
            WHERE l.course_id = k.course_id AND l.published = 1 AND p.user_id = ?) AS done
       FROM cards k
       LEFT JOIN courses c ON c.id = k.course_id
       LEFT JOIN user_cards u ON u.card_id = k.id AND u.user_id = ?
       WHERE k.active = 1 AND ((k.course_id IS NOT NULL AND c.published = 1) OR k.season IS NOT NULL)
       ${CARD_ORDER}`
      )
      .all(userId, userId) as Omit<AlbumCard, "number">[];
  return numbered(rows);
}

/** Todos los cromos (también inactivos), para el administrador. */
export async function listAllCards(): Promise<Card[]> {
  return numbered(
    await db.prepare(`SELECT ${CARD_SELECT} FROM cards k LEFT JOIN courses c ON c.id = k.course_id ${CARD_ORDER}`).all() as Omit<Card, "number">[]
  );
}

export type UnlockedCard = Card & {
  unlocked_id: string;
  unlocked_at: string;
  earned_at: string | null;
  holo_at: string | null;
  user_id: string;
  user_name: string;
  user_avatar: string | null;
};

/** Un cromo conseguido (para la página pública de compartir y el certificado). */
export async function getUnlocked(unlockedId: string): Promise<UnlockedCard | undefined> {
  const row = await db
      .prepare(
        `SELECT ${CARD_SELECT}, u.id AS unlocked_id, u.unlocked_at, u.earned_at, u.holo_at, us.id AS user_id, us.name AS user_name, us.avatar AS user_avatar
       FROM user_cards u
       JOIN cards k ON k.id = u.card_id
       LEFT JOIN courses c ON c.id = k.course_id
       JOIN users us ON us.id = u.user_id
       WHERE u.id = ?`
      )
      .get(unlockedId) as Omit<UnlockedCard, "number"> | undefined;
  if (!row) return undefined;
  const number = (await listAllCards()).find((c) => c.id === row.id)?.number ?? 0;
  return { ...row, number };
}

/** Id del certificado (cromo conseguido) del usuario en un curso, si ya lo terminó. */
export async function getCertificateId(userId: string, courseId: string): Promise<string | null> {
  const r = await db
      .prepare("SELECT u.id FROM user_cards u JOIN cards k ON k.id = u.card_id WHERE u.user_id = ? AND k.course_id = ? AND u.earned_at IS NOT NULL LIMIT 1")
      .get(userId, courseId) as { id: string } | undefined;
  return r?.id ?? null;
}

/** Los certificados que ya tiene el alumno (uno por curso terminado), el último primero. Para el buscador. */
export async function listCertificates(userId: string): Promise<{ id: string; title: string; course_id: string; earned_at: string }[]> {
  return (await db
    .prepare(
      `SELECT u.id, c.title, c.id AS course_id, u.earned_at FROM user_cards u JOIN cards k ON k.id = u.card_id JOIN courses c ON c.id = k.course_id
       WHERE u.user_id = ? AND u.earned_at IS NOT NULL ORDER BY u.earned_at DESC LIMIT 60`,
    )
    .all(userId)) as { id: string; title: string; course_id: string; earned_at: string }[];
}

export async function getOwnerName(): Promise<string> {
  const r = await db.prepare("SELECT name FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1").get() as
    | { name: string }
    | undefined;
  // La cuenta de Pau se llama «Pau admin» en la escuela: en un certificado firma con su nombre
  return /\badmin$/i.test(r?.name ?? "") ? "Pau Martí" : (r?.name ?? "");
}
