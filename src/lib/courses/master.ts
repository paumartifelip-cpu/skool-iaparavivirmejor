import "server-only";
import { cache } from "react";
import { db } from "@/lib/core/db";
import titles from "@/lib/courses/master-titles.json";
import type { Lesson, Module } from "@/lib/courses/queries";

/**
 * Vista «Máster»: el programa organizado como el plan de estudios de un máster universitario
 * (módulos → asignaturas → unidades → sesiones), con títulos formales.
 *
 * Cada asignatura junta los bloques de su tema aunque en la web estén en cursos distintos,
 * y las lecciones repetidas (copias en otros cursos) salen una sola vez.
 * Los cursos y títulos de Skool no cambian: todo esto solo se ve en esta vista.
 */
type Titles = { courses: Record<string, string>; modules: Record<string, string>; lessons: Record<string, string> };
const T = titles as Titles;

export const masterCourseTitle = (id: string) => T.courses[id];
export const masterModuleTitle = (id: string) => T.modules[id];
export const masterLessonTitle = (id: string) => T.lessons[id];

export type Character = "Obligatoria" | "Optativa" | "Complementaria";
type SubjectDef = { title: string; character: Character; blocks: string[] };
type ModuleDef = { title: string; summary: string; subjects: SubjectDef[] };

/** El plan de estudios. `blocks` son ids de bloques (módulos de la web), en el orden en que se estudian. */
const PLAN: ModuleDef[] = [
  {
    title: "Fundamentos de la inteligencia artificial aplicada",
    summary: "Orientación al programa, nuevo modelo de vida y trabajo, y comunicación eficaz con la IA.",
    subjects: [
      { title: "Acogida y orientación al programa", character: "Obligatoria", blocks: ["2157c8e46d68b90f"] },
      { title: "Diseño de vida y apalancamiento con IA", character: "Obligatoria", blocks: ["c1657312e9f6a120", "ea131eb782f49df5"] },
      { title: "Ingeniería de instrucciones y de contexto", character: "Obligatoria", blocks: ["7444f4de11a6484e", "77f9071e4b6b1cb9"] },
      { title: "Valor, apalancamiento y activos digitales", character: "Obligatoria", blocks: ["72fa7f4fb842b09f"] },
    ],
  },
  {
    title: "Marca personal y estrategia de contenidos",
    summary: "Construcción de la marca personal, ideación y creación de contenido para redes.",
    subjects: [
      { title: "Estrategia de marca personal y posicionamiento digital", character: "Obligatoria", blocks: ["23759000a330f705", "642ae975b77ff5cf"] },
      { title: "Estrategia de contenidos para redes sociales", character: "Optativa", blocks: ["bade9a12cf487701", "30f6861403e0247e", "e211ab8e5feda2c6"] },
    ],
  },
  {
    title: "Asistentes y agentes de IA",
    summary: "ChatGPT, Claude, Gemini y asistentes personalizados que trabajan para tu negocio.",
    subjects: [
      { title: "ChatGPT aplicado al negocio y asistentes GPT", character: "Optativa", blocks: ["c2e692336e5b87d6", "f3e5d69d4cafcd7f"] },
      { title: "Uso avanzado de Claude", character: "Optativa", blocks: ["e13bec7cf0dcf8fa", "486668ed0840654b"] },
      { title: "Asistentes personalizados: Gems, skills y Pickaxe", character: "Optativa", blocks: ["6ad9b68cea18ceaf", "a402d78c1f3eee52", "261d34dcf58c555c"] },
      { title: "Empleados virtuales de IA para el negocio", character: "Optativa", blocks: ["0c60e72e5c7999ae"] },
    ],
  },
  {
    title: "Ecosistema de inteligencia artificial de Google",
    summary: "Gemini, NotebookLM, Workspace, Opal, Spark y el resto de herramientas de Google.",
    subjects: [
      { title: "Herramientas de IA de Google para la productividad", character: "Optativa", blocks: ["145c2b3c06642b15", "989fa6c6a06f9189", "88b343d6322ad502"] },
      { title: "NotebookLM: investigación, mapas y pódcast", character: "Optativa", blocks: ["f55bf0bbb4529bf2", "1a1c258455d021a0"] },
      { title: "Automatizaciones sin código con Google Opal", character: "Optativa", blocks: ["32b159ef49c0a79c"] },
      { title: "Agentes autónomos con Gemini Spark", character: "Optativa", blocks: ["830a0537bf5902e9"] },
    ],
  },
  {
    title: "Desarrollo de software y web con IA",
    summary: "Programar aplicaciones y webs con agentes de IA, sin ser programador.",
    subjects: [
      { title: "Desarrollo de aplicaciones con Google Antigravity", character: "Optativa", blocks: ["c1d2e72358174a3d", "454305132540f1d0", "bc361e8499510c8f", "8063f00958e276f3"] },
      { title: "Desarrollo web y de aplicaciones asistido por IA", character: "Optativa", blocks: ["04bc56d40666553f", "7de085fb37656c3f", "91acc1aee8225b99"] },
      { title: "Diseño web profesional y principios de interfaz", character: "Optativa", blocks: ["9b5042254228abb9"] },
    ],
  },
  {
    title: "Producción creativa y audiovisual con IA",
    summary: "Imagen, vídeo, avatares, edición, música y diseño con herramientas generativas.",
    subjects: [
      { title: "Imagen generativa y recursos visuales", character: "Obligatoria", blocks: ["77f25c52aa7ff1c4", "53c2ad9b800841ca", "1966388d07abfc1b"] },
      { title: "Generación de vídeo con IA", character: "Obligatoria", blocks: ["7f525054386065af", "9a960c960f08bfd1"] },
      { title: "Producción audiovisual con Higgsfield", character: "Optativa", blocks: ["21906e93a13e4796"] },
      { title: "Avatares digitales para vídeo", character: "Optativa", blocks: ["914881ad40a60977"] },
      { title: "Edición y reutilización de vídeo", character: "Obligatoria", blocks: ["18ce57b95d03214b", "454e1009b8839615"] },
      { title: "Composición musical con IA", character: "Obligatoria", blocks: ["9803709c5b008caa"] },
      { title: "Diseño arquitectónico asistido por IA", character: "Optativa", blocks: ["778de84562760db2"] },
    ],
  },
  {
    title: "Automatización de procesos empresariales",
    summary: "Agentes y flujos automáticos con n8n y soluciones listas para negocios.",
    subjects: [
      { title: "Automatización y agentes de IA con n8n", character: "Obligatoria", blocks: ["20a1a84163572849", "9c03f4643c5e1882"] },
      { title: "Automatizaciones esenciales para la empresa", character: "Optativa", blocks: ["6c92fefcfbd90687", "ee561f62e921962d", "bee23695f67c431a", "b59ecc7492cc2414", "83ee767ed73d0b29"] },
      { title: "Soluciones automatizadas para negocios locales", character: "Optativa", blocks: ["b3b5daaef7c45de6", "f4d7e7f29887c808", "6d1fad36497abdef", "38021ba805011a7c"] },
    ],
  },
  {
    title: "Estrategia comercial, ventas y monetización",
    summary: "Del primer ingreso al sistema de ventas: cliente, oferta, proceso de venta y embudos.",
    subjects: [
      { title: "Fundamentos de la generación de ingresos", character: "Obligatoria", blocks: ["aa07ec60046b1df4"] },
      { title: "Cliente, oferta y proceso de venta", character: "Obligatoria", blocks: ["0afd4c8925728d68", "b0b21c07fc1c0092", "44a7f3d235c7d168"] },
      { title: "Sistema de ventas: aplicación práctica", character: "Obligatoria", blocks: ["4a7b23df2d3ba2f6", "c1074659d4797411"] },
      { title: "Embudos de venta y fidelización de clientes", character: "Optativa", blocks: ["5e1cbd76a2ec3290"] },
      { title: "Monetización del conocimiento y venta con IA", character: "Optativa", blocks: ["ac5f53ca3a0ed052", "7ea6d2f20c8b139c"] },
      { title: "Lecturas de negocio, ventas y riqueza", character: "Optativa", blocks: ["aaa684b4c614b2d2", "27a4638fb4cc5ecd"] },
    ],
  },
  {
    title: "Finanzas, fiscalidad y movilidad internacional",
    summary: "Patrimonio personal, impuestos, sociedades en EE. UU. y residencia fiscal.",
    subjects: [
      { title: "Gestión e inversión del patrimonio personal", character: "Obligatoria", blocks: ["54919d1d768d8ff9", "11ad84ee908d6059"] },
      { title: "Fiscalidad para autónomos y pequeños negocios", character: "Optativa", blocks: ["37e591b68487054e"] },
      { title: "Constitución y gestión de una LLC en Estados Unidos", character: "Optativa", blocks: ["3a8524756debb1f3"] },
      { title: "Residencia fiscal internacional", character: "Optativa", blocks: ["c31d5498025fcc04"] },
    ],
  },
  {
    title: "Bienestar, productividad y desarrollo personal",
    summary: "Enfoque profesional, salud y filosofía de vida.",
    subjects: [
      { title: "Foco y especialización profesional", character: "Optativa", blocks: ["def60db2798f853e"] },
      { title: "Nutrición y longevidad", character: "Optativa", blocks: ["1458aaaf092bac51"] },
      { title: "Filosofía japonesa aplicada al bienestar", character: "Optativa", blocks: ["9e10e78218f6c855", "ea453d8070f9abea"] },
    ],
  },
  {
    title: "Seminarios, conferencias y comunidad",
    summary: "Clases en directo, conferencias, actualidad de la IA, mentoría y vida en comunidad.",
    subjects: [
      { title: "Seminario semanal en directo", character: "Complementaria", blocks: ["8772cdea200d7af0", "0b4fc4654cdd50df", "2f334a575c6ecd77"] },
      { title: "Ciclo de conferencias con profesionales", character: "Complementaria", blocks: ["95da03bbc9c41a30", "e45f7aaacde52e74"] },
      { title: "Actualidad de la inteligencia artificial", character: "Complementaria", blocks: ["194af1a3593c6c45", "9c4f160a80b920f2"] },
      { title: "Comunidad: trabajo en grupo, casos de éxito y encuentros", character: "Complementaria", blocks: ["e36dd807e15e31ea", "9508545f81f59498", "81a201b1df8b4ac4", "81815b4d95724b72"] },
      { title: "Mentoría individual", character: "Complementaria", blocks: ["9bd58b8b0773ad9f"] },
      { title: "Hotel Leaders Club: dirección hotelera con IA", character: "Complementaria", blocks: ["2f00da69cf673d5d"] },
      { title: "Programa de segundo año", character: "Complementaria", blocks: ["ccf813dada0324dd"] },
    ],
  },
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
export type MasterModule = { roman: string; title: string; summary: string; subjects: MasterSubject[] };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");

/**
 * El plan completo con sus bloques y sesiones reales (sin el texto de las lecciones, que pesa).
 * `visibleCourses`: cursos que esta persona puede ver; los bloques de otros cursos no salen.
 * Bloques nuevos que aún no están en el plan aparecen al final, en «Otras asignaturas», para que no se pierda nada.
 */
export const loadMasterPlan = cache(async (visibleCourses: string[], isAdmin: boolean): Promise<MasterModule[]> => {
  const visible = new Set(visibleCourses);
  const [mods, lessons] = await Promise.all([
    db.prepare("SELECT id, course_id, title, position FROM modules ORDER BY position, id").all() as Promise<Omit<Module, "lessons">[]>,
    db
      .prepare(
        `SELECT id, course_id, module_id, title, position, video_url, published FROM lessons ${isAdmin ? "" : "WHERE published = 1"} ORDER BY position, id`
      )
      .all() as Promise<LightLesson[]>,
  ]);
  const byModule = new Map<string, LightLesson[]>();
  for (const l of lessons) (byModule.get(l.module_id) ?? byModule.set(l.module_id, []).get(l.module_id)!).push(l);
  const modById = new Map(mods.map((m) => [m.id, m]));
  const seen = new Set<string>(); // lecciones ya puestas (por vídeo o por título): las copias salen una vez
  const used = new Set<string>();

  const unitOf = (blockId: string): MasterUnit | null => {
    const m = modById.get(blockId);
    if (!m || !visible.has(m.course_id)) return null;
    used.add(blockId);
    const ls = (byModule.get(blockId) ?? []).filter((l) => {
      const keys = [l.video_url ? `v:${l.video_url}` : "", `t:${norm(l.title)}`].filter(Boolean);
      if (keys.some((k) => seen.has(k))) return false;
      keys.forEach((k) => seen.add(k));
      return true;
    });
    if (!ls.length) return null;
    return {
      ...m,
      title: masterModuleTitle(m.id) ?? m.title,
      lessons: ls.map((l) => ({ ...l, content: "", title: masterLessonTitle(l.id) ?? l.title })),
    };
  };

  const build = (defs: SubjectDef[], mi: number) =>
    defs
      .map((s) => ({ ...s, units: s.blocks.map(unitOf).filter((u): u is MasterUnit => !!u) }))
      .filter((s) => s.units.length)
      .map((s, k) => ({
        code: `M${mi}.${String(k + 1).padStart(2, "0")}`,
        title: s.title,
        character: s.character,
        units: s.units,
        courseIds: [...new Set(s.units.map((u) => u.course_id))],
      }));

  const out: MasterModule[] = [];
  PLAN.forEach((m) => {
    const subjects = build(m.subjects, out.length + 1);
    if (subjects.length) out.push({ roman: roman(out.length + 1), title: m.title, summary: m.summary, subjects });
  });
  // Bloques que no están en el plan (p. ej. creados después): al final, agrupados por su curso
  const leftovers = new Map<string, string[]>();
  for (const m of mods) if (!used.has(m.id) && visible.has(m.course_id)) (leftovers.get(m.course_id) ?? leftovers.set(m.course_id, []).get(m.course_id)!).push(m.id);
  if (leftovers.size) {
    const defs = [...leftovers].map(([courseId, blocks]) => ({
      title: masterCourseTitle(courseId) ?? "Otras sesiones",
      character: "Optativa" as Character,
      blocks,
    }));
    const subjects = build(defs, out.length + 1);
    if (subjects.length) out.push({ roman: roman(out.length + 1), title: "Otras asignaturas", summary: "", subjects });
  }
  return out;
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
