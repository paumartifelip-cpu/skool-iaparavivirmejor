import "server-only";
import titles from "@/lib/courses/master-titles.json";

/**
 * Vista «Máster»: el programa organizado como un plan de estudios (módulos → asignaturas → unidades → sesiones),
 * con títulos formales. Los títulos de Skool no cambian: estos solo se ven en esta vista.
 * Estructura inspirada en los másteres universitarios españoles (módulos que agrupan asignaturas, obligatorias u optativas).
 */
type Titles = { courses: Record<string, string>; modules: Record<string, string>; lessons: Record<string, string> };
const T = titles as Titles;

export const masterCourseTitle = (id: string) => T.courses[id];
export const masterModuleTitle = (id: string) => T.modules[id];
export const masterLessonTitle = (id: string) => T.lessons[id];

export type Character = "Obligatorio" | "Optativo" | "Complementario";

/** Estantería de la web → módulo del máster, en el orden del plan de estudios. */
export const MASTER_MODULES: { shelf: string; title: string; character: Character; summary: string }[] = [
  { shelf: "El camino", title: "Itinerario troncal: de los fundamentos a la monetización", character: "Obligatorio", summary: "Fundamentos de la IA, marca personal, comunicación, creación y modelo de negocio." },
  { shelf: "ChatGPT, Claude y compañía", title: "Asistentes de inteligencia artificial conversacional", character: "Optativo", summary: "Uso avanzado de ChatGPT, Claude y otros asistentes: contexto, instrucciones y habilidades." },
  { shelf: "El universo Google", title: "Ecosistema de inteligencia artificial de Google", character: "Optativo", summary: "Herramientas de IA de Google para crear, programar y producir." },
  { shelf: "Crea como un estudio entero", title: "Producción creativa y audiovisual con IA", character: "Optativo", summary: "Vídeo, diseño y contenido con herramientas generativas." },
  { shelf: "Automatiza tu negocio", title: "Automatización de procesos empresariales", character: "Optativo", summary: "Agentes y flujos automáticos para el día a día de un negocio." },
  { shelf: "Vender y cobrar", title: "Estrategia comercial, ventas y monetización", character: "Optativo", summary: "Oferta, persuasión, venta y cobro de productos y servicios." },
  { shelf: "Dinero, impuestos y libertad", title: "Finanzas, fiscalidad y movilidad internacional", character: "Optativo", summary: "Gestión del dinero, impuestos y residencia para profesionales digitales." },
  { shelf: "Vive mejor", title: "Bienestar, productividad y desarrollo personal", character: "Optativo", summary: "Hábitos, enfoque, salud y calidad de vida con apoyo de la IA." },
  { shelf: "Novedades de la IA", title: "Actualidad e innovación en inteligencia artificial", character: "Optativo", summary: "Seguimiento de los lanzamientos y tendencias más recientes." },
  { shelf: "En directo y en comunidad", title: "Seminarios, conferencias y tutorías", character: "Complementario", summary: "Sesiones en directo, conferencias, casos de éxito y tutorías grupales." },
];

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV"];
export const roman = (n: number) => ROMAN[n - 1] ?? String(n);

/** Agrupa los cursos en módulos del máster, con código de asignatura (M1.01, M1.02…). */
export function masterPlan<C extends { id: string; title: string; shelf: string | null }>(courses: C[]) {
  const known = new Set(MASTER_MODULES.map((m) => m.shelf));
  const groups = MASTER_MODULES.map((m) => ({ ...m, courses: courses.filter((c) => c.shelf === m.shelf) }));
  const rest = courses.filter((c) => !c.shelf || !known.has(c.shelf));
  if (rest.length) groups.push({ shelf: "", title: "Otras asignaturas", character: "Optativo", summary: "", courses: rest });
  return groups
    .filter((g) => g.courses.length)
    .map((g, i) => ({
      ...g,
      number: i + 1,
      roman: roman(i + 1),
      courses: g.courses.map((c, k) => ({ ...c, code: `M${i + 1}.${String(k + 1).padStart(2, "0")}`, masterTitle: masterCourseTitle(c.id) ?? c.title })),
    }));
}

/** Código de asignatura de un curso (para la cabecera de la lección en la vista Máster). */
export function masterCode<C extends { id: string; title: string; shelf: string | null }>(courses: C[], id: string) {
  for (const g of masterPlan(courses)) {
    const c = g.courses.find((x) => x.id === id);
    if (c) return { code: c.code, module: `Módulo ${g.roman}` };
  }
  return null;
}
