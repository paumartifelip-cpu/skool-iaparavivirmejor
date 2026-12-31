import "server-only";
import { cache } from "react";
import { db } from "@/lib/core/db";
import { phaseOf, PHASES, shelfRank } from "@/lib/courses/phases";
import titles from "@/lib/courses/master-titles.json";
import type { Lesson, Module } from "@/lib/courses/queries";

/**
 * Vista «Máster»: el programa organizado como el plan de estudios de un máster universitario
 * (módulos → asignaturas → unidades → sesiones), con títulos formales.
 *
 * Va por apartados, como las demás vistas (el camino, IA básica, ChatGPT, Gemini, Claude, IA avanzada, monetización…, y al final la Biblioteca).
 * Una asignatura puede juntar varios cursos,
 * y las lecciones repetidas (copias en otros cursos) salen una sola vez.
 * Los cursos y títulos de Skool no cambian: todo esto solo se ve en esta vista.
 */
type Titles = { courses: Record<string, string>; modules: Record<string, string>; lessons: Record<string, string>; about: Record<string, string> };
const T = titles as Titles;

export const masterCourseTitle = (id: string) => T.courses[id];
/** De qué va la asignatura, en tono formal (la descripción del curso es más informal y no se usa aquí). */
export const masterAbout = (id: string) => T.about[id] ?? "";
export const masterModuleTitle = (id: string) => T.modules[id];
export const masterLessonTitle = (id: string) => T.lessons[id];

export type Character = "Obligatoria" | "Optativa" | "Complementaria";
/**
 * Una asignatura: o bien cursos enteros (`courses`, todos sus bloques en orden) o bloques sueltos (`blocks`).
 * Sin `title`, usa el título de máster del curso (master-titles.json).
 * `full`: sale con todas sus lecciones aunque estén también en otro curso.
 */
type SubjectDef = { title?: string; character: Character; blocks?: string[]; courses?: string[]; full?: boolean };
/** `title` es el apartado (la «fila» de los cursos): dice en qué fase va (phases.ts). `code`: módulo sin número (bienvenida, seminarios). */
type ModuleDef = { title: string; summary: string; subjects: SubjectDef[]; code?: string };

const ob = (...courses: string[]): SubjectDef => ({ character: "Obligatoria", courses });
const op = (...courses: string[]): SubjectDef => ({ character: "Optativa", courses });

/**
 * El plan de estudios, por apartados (los mismos que en las demás vistas):
 * bienvenida, el camino (cursos 01 a 05), IA básica, ChatGPT, Gemini, Claude, IA avanzada y un módulo por especialidad.
 * Las fases que los agrupan y el orden en que se ven están en phases.ts. Los Lunes van los primeros aquí solo para que
 * sus copias en otros cursos no se repitan; se ven al final, con la Biblioteca y las Apps. Los cursos que no están aquí salen al final, agrupados por su apartado.
 */
const PLAN: ModuleDef[] = [
  {
    code: "S",
    title: "Lunes de Skool",
    summary: "Las clases en directo de cada lunes: grabaciones de todo lo que se enseña en vivo.",
    subjects: [{ title: "Lunes de Skool", character: "Complementaria", courses: ["cfbefd671f29456e"] }],
  },
  {
    code: "B",
    title: "Bienvenida",
    summary: "Cómo funciona la escuela y por dónde empezar.",
    subjects: [ob("587173b6ef444d97")],
  },
  {
    title: "El camino",
    summary: "Los cinco cursos del camino, en orden: la columna vertebral del programa.",
    subjects: [
      ob("7ce5fd0a82b24680"),
      ob("d4f62babd0414a14"),
      ob("dd3a1a2910c948dd"),
      ob("6380e58ae6e24b3d"),
      ob("54ff1af6571c4cc7"),
    ],
  },
  {
    title: "IA básica",
    summary: "Todo lo básico de la IA desde cero: qué es un prompt, una skill, un agente… Antes de entrar en cada herramienta.",
    subjects: [ob("380e292683294036")],
  },
  { title: "ChatGPT", summary: "La IA más conocida, a fondo.", subjects: [ob("9451dc63176b127e"), ob("634b666d9d194c92")] },
  {
    title: "Gemini",
    summary: "La IA de Google y todas sus herramientas.",
    subjects: [ob("ad1e89cc3bfeba3b"), ob("cbe0a5b903f3435a"), ob("ccff90975fc24296"), ob("35d7916947c64110"), ob("7a9c3a330d8f4683"), { ...ob("c016194dc0eb4ae0"), full: true }],
  },
  { title: "Claude", summary: "La IA que mejor escribe y piensa contigo.", subjects: [ob("e1b6ae5154f50464"), ob("12d4dbce2b844e5b")] },
  { title: "IA avanzada", summary: "Para ir un paso más allá con la IA.", subjects: [op("ff7acd1dd8934c0f"), op("4a9a7925f96e4dc3"), op("79fbeba75b01af05")] },
  {
    title: "Monetización",
    summary: "Ganar dinero con lo que sabes y con la IA, y cuidar tu foco.",
    subjects: [{ ...op("efe6a875a3de3fb0"), full: true }, { ...op("95d633703ec3d175"), full: true }, op("0ebac5164a964ba3"), op("7075847a1d5240c0"), op("1dc5ff91aa9447d2"), op("d7a796065b5e4ee7")],
  },
  { title: "Audiovisual", summary: "Imagen, vídeo y contenido para redes con IA.", subjects: [op("89d12381368c404e"), { ...op("84d278de95b4003f"), full: true }, { ...op("4d89c00ab000b7e1"), full: true }, { ...op("4090d6ed4f1be23f"), full: true }, { ...op("35f0aec192ad1276"), full: true }, op("f7fef6471cd94bdb"), op("8711416bb25d4d80")] },
  { title: "Redes sociales", summary: "Hacer crecer un canal de YouTube y una cuenta de Instagram, paso a paso.", subjects: [op("59c9ca7d05963c45"), op("595d121486557c62"), op("b873e4ce8b0056f3"), op("2c1de73549e6b81e")] },
  { title: "Ventas", summary: "Vender con IA y convertir desconocidos en clientes.", subjects: [{ ...op("9a18dcd21daddb08"), full: true }, op("fc51934250d14fb0"), op("d49c7cd7b8e14d9b"), op("b24f792ef3914652"), op("5cf47ee6fd5fec54")] },
  { title: "Diseño", summary: "Diseño web e interfaces con aspecto profesional.", subjects: [op("f6ac1ce289ab4cbc"), op("10e1505f793b4183")] },
  { title: "Automatizaciones", summary: "Que la máquina trabaje por ti.", subjects: [op("80e9e0a25fdf4d18"), op("c20590ba75024649"), op("1ec5747735f5454e")] },
];

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV"];
export const roman = (n: number) => ROMAN[n - 1] ?? String(n);

type LightLesson = Pick<Lesson, "id" | "course_id" | "module_id" | "title" | "position" | "video_url" | "published">;
export type MasterUnit = Module & { lessons: (LightLesson & Lesson)[] };
export type MasterSubject = {
  code: string;
  title: string;
  character: Character;
  units: MasterUnit[];
  courseIds: string[];
};
/** `label`: «Módulo III» (vacío en bienvenida, seminarios y recursos). `id`: para los enlaces dentro de la página. */
export type MasterModule = { id: string; phase: string; label: string; title: string; summary: string; subjects: MasterSubject[] };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");

/** Lo que hace falta de la base de datos para montar el plan (igual para todos): se puede pedir por adelantado. */
export const masterPlanRows = (isAdmin: boolean) =>
  Promise.all([
    db.prepare("SELECT id, course_id, title, position FROM modules ORDER BY position, id").all() as Promise<Omit<Module, "lessons">[]>,
    db
      .prepare(
        `SELECT id, course_id, module_id, title, position, video_url, published FROM lessons ${isAdmin ? "" : "WHERE published = 1"} ORDER BY position, id`
      )
      .all() as Promise<LightLesson[]>,
    db.prepare("SELECT id, title, shelf FROM courses ORDER BY position, id").all() as Promise<{ id: string; title: string; shelf: string | null }[]>,
  ]);

/**
 * El plan completo con sus bloques y sesiones reales (sin el texto de las lecciones, que pesa).
 * `visibleCourses`: cursos que esta persona puede ver; los bloques de otros cursos no salen.
 * Bloques nuevos que aún no están en el plan aparecen al final, en «Otras asignaturas», para que no se pierda nada.
 */
export const loadMasterPlan = cache(async (visibleCourses: string[], isAdmin: boolean): Promise<MasterModule[]> => {
  const visible = new Set(visibleCourses);
  const [mods, lessons, courseRows] = await masterPlanRows(isAdmin);
  const courseById = new Map(courseRows.map((c) => [c.id, c]));
  /** Los bloques de unos cursos, curso a curso y en su orden. */
  const blocksOf = (ids: string[]) => ids.flatMap((id) => mods.filter((m) => m.course_id === id).map((m) => m.id));
  const byModule = new Map<string, LightLesson[]>();
  for (const l of lessons) (byModule.get(l.module_id) ?? byModule.set(l.module_id, []).get(l.module_id)!).push(l);
  const modById = new Map(mods.map((m) => [m.id, m]));
  const seen = new Set<string>(); // lecciones ya puestas (por vídeo o por título): las copias salen una vez
  const used = new Set<string>();

  /** Las unidades de una asignatura. Un curso del plan que es copia entera de otro (p. ej. 21 Peldaños, que también
   *  está en el camino 05) sale igualmente en su apartado, con todas sus lecciones. */
  const unitsOf = (s: SubjectDef): MasterUnit[] => {
    const ids = [...(s.blocks ?? []), ...blocksOf(s.courses ?? [])];
    const units = ids.map((b) => unitOf(b, false, s.full)).filter((u): u is MasterUnit => !!u);
    if (units.length || !s.courses?.length || s.blocks?.length) return units;
    return ids.map((b) => unitOf(b, true)).filter((u): u is MasterUnit => !!u);
  };
  const unitOf = (blockId: string, force = false, full = false): MasterUnit | null => {
    const m = modById.get(blockId);
    if (!m || !visible.has(m.course_id)) return null;
    used.add(blockId);
    const all = byModule.get(blockId) ?? [];
    let ls = all.filter((l) => {
      const keys = [l.video_url ? `v:${l.video_url}` : "", `t:${norm(l.title)}`].filter(Boolean);
      if (keys.some((k) => seen.has(k))) return false;
      keys.forEach((k) => seen.add(k));
      return true;
    });
    if (full || (!ls.length && force)) ls = all;
    if (!ls.length) return null;
    return {
      ...m,
      title: masterModuleTitle(m.id) ?? m.title,
      lessons: ls.map((l) => ({ ...l, content: "", title: masterLessonTitle(l.id) ?? l.title })),
    };
  };

  const build = (defs: SubjectDef[], prefix: string) =>
    defs
      .map((s) => ({
        ...s,
        title: s.title ?? (s.courses?.[0] ? (masterCourseTitle(s.courses[0]) ?? courseById.get(s.courses[0])?.title ?? "Asignatura") : "Asignatura"),
        units: unitsOf(s),
      }))
      .filter((s) => s.units.length)
      .map((s, k) => ({
        code: `${prefix}.${String(k + 1).padStart(2, "0")}`,
        title: s.title,
        character: s.character,
        units: s.units,
        courseIds: [...new Set(s.units.map((u) => u.course_id))],
      }));

  const out: MasterModule[] = [];
  let seq = 0;
  PLAN.forEach((m) => {
    const code = m.code ?? `M${seq + 1}`;
    const subjects = build(m.subjects, code);
    if (!subjects.length) return;
    if (!m.code) seq++;
    out.push({ id: code, phase: phaseOf(m.title).key, label: m.code ? "" : `Módulo ${roman(seq)}`, title: m.title, summary: m.summary, subjects });
  });
  // Cursos que no están en el plan (o creados después): al final, un módulo por apartado y una asignatura por curso
  const leftovers = new Map<string, string[]>();
  for (const c of courseRows) {
    if (!visible.has(c.id) || !mods.some((m) => m.course_id === c.id && !used.has(m.id))) continue;
    const shelf = c.shelf?.trim() || "Otras asignaturas";
    (leftovers.get(shelf) ?? leftovers.set(shelf, []).get(shelf)!).push(c.id);
  }
  let extra = 0;
  for (const [shelf, ids] of leftovers) {
    const defs = ids.map((id) => ({
      character: "Complementaria" as Character,
      blocks: mods.filter((m) => m.course_id === id && !used.has(m.id)).map((m) => m.id),
      title: masterCourseTitle(id) ?? courseById.get(id)?.title,
    }));
    const subjects = build(defs, `R${extra + 1}`);
    const summary =
      shelf === "Biblioteca"
        ? "Todo lo demás para seguir aprendiendo: comunidad, finanzas, bienestar y herramientas."
        : /^apps?$/i.test(shelf)
          ? "Las aplicaciones de la escuela: cómo usar cada una en tu día a día."
          : "";
    if (subjects.length) {
      extra++;
      out.push({ id: `R${extra}`, phase: phaseOf(shelf).key, label: "", title: shelf, summary, subjects });
    }
  }
  const phaseRank = (m: MasterModule) => PHASES.findIndex((p) => p.key === m.phase);
  return out.sort((a, b) => phaseRank(a) - phaseRank(b) || shelfRank(a.title) - shelfRank(b.title));
});

/** Busca una asignatura por su código (M5.01…). */
export function findSubject(plan: MasterModule[], code: string | undefined) {
  if (!code) return null;
  for (const m of plan) {
    const s = m.subjects.find((x) => x.code === code);
    if (s) return { module: m, subject: s };
  }
  return null;
}

/** Primera asignatura que contiene esta lección (para llegar a una lección sin código y seguir en el máster). */
export function subjectOfLesson(plan: MasterModule[], lessonId: string) {
  for (const m of plan) for (const s of m.subjects) if (s.units.some((u) => u.lessons.some((l) => l.id === lessonId))) return { module: m, subject: s };
  return null;
}
