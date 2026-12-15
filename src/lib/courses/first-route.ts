import "server-only";
import type { User } from "@/lib/auth/auth";
import { lessonCourseFor } from "@/lib/auth/access";
import { db } from "@/lib/core/db";
import { cached } from "@/lib/core/memo";

/**
 * La primera semana: al entrar, cada alumno elige qué quiere conseguir y le sale una ruta corta
 * de 5 lecciones que acaba en un primer logro real. Sale de «Rutas recomendadas» de
 * docs/estructura-skool.md. Cada paso se busca por el título exacto del curso y de la lección
 * (los de Skool), así no depende de los ids de la base de datos; `npm run check:data` avisa si
 * alguno deja de existir.
 */
export type GoalKey = "dinero" | "tiempo" | "marca" | "automatizar" | "calma";

export type Route = {
  key: GoalKey;
  emoji: string;
  /** Lo que el alumno quiere conseguir, en sus palabras. */
  goal: string;
  /** El primer logro al acabar la ruta. */
  win: string;
  bg: string;
  steps: [course: string, lesson: string][];
};

export const ROUTES: Route[] = [
  {
    key: "dinero",
    emoji: "💸",
    goal: "Ganar dinero con lo que sé",
    win: "Tu primera mini-oferta, lista para vender",
    bg: "linear-gradient(160deg,#ffcd2e,#c77700)",
    steps: [
      ["05 - MONETIZA Y VIVE LIBRE", "1.1 El primer paso para vivir con más libertad"],
      ["05 - MONETIZA Y VIVE LIBRE", "1.3 Cobras por ayudar"],
      ["Saber y cobrar", "02. Saber y Cobrar: Lo que sabes en un servicio"],
      ["21 Peldaños para Tacaños", "EJERCICIO 01 - Encuentra quién te puede pagar"],
      ["21 Peldaños para Tacaños", "EJERCICIO 02 - Crea una mini-oferta"],
    ],
  },
  {
    key: "tiempo",
    emoji: "⏱️",
    goal: "Que la IA me ahorre tiempo",
    win: "Tu asistente de IA ya conoce tu trabajo",
    bg: "linear-gradient(160deg,#0a84ff,#0b2a6b)",
    steps: [
      ["03 - EL LENGUAJE DEL PODER", "01. Domina ChatGPT como tu asistente personal."],
      ["03 - EL LENGUAJE DEL PODER", "02. La estructura de un buen prompt"],
      ["Contexto o Pretexto", "01. La máquina no te lee la mente"],
      ["Contexto o Pretexto", "05. Díselo una vez y para siempre"],
      ["GPT OLE OLE OLE", "01. Haz que Chat GPT Conozca tu negocio"],
    ],
  },
  {
    key: "marca",
    emoji: "📣",
    goal: "Crear contenido y mi marca",
    win: "Tu primer post útil, publicado",
    bg: "linear-gradient(160deg,#ff2d55,#ff9f0a)",
    steps: [
      ["01- EL DESPERTAR", "03. Qué es de verdad una Marca Personal"],
      ["02 - LANZA TU MARCA", "01. Elige el tema"],
      ["02 - LANZA TU MARCA", "03. Optimiza tu perfil"],
      ["Contenido Cundido, Marido Dormido", "01. Crea contenido que atrae y vende"],
      ["02 - LANZA TU MARCA", "04. Publica tu primer post útil"],
    ],
  },
  {
    key: "automatizar",
    emoji: "🤖",
    goal: "Automatizar mi negocio",
    win: "Tu primer agente, contestando por ti",
    bg: "linear-gradient(160deg,#00c2a8,#04384a)",
    steps: [
      ["Que Sude la Máquina", "01. N8N Tu Mejor Amigo"],
      ["Que Sude la Máquina", "02. Agente de N8N con Vitaminas"],
      ["Que Sude la Máquina", "04. Conecta tu agente con Telegram"],
      ["Los Cinco Magníficos", "01. Respuestas Asistente Whatsapp Meta Ads"],
      ["Los Cinco Magníficos", "02. Seguimiento de clientes"],
    ],
  },
  {
    key: "calma",
    emoji: "🌿",
    goal: "Enfocarme y vivir mejor",
    win: "Tu semana con una sola prioridad clara",
    bg: "linear-gradient(160deg,#34c759,#0b3d2a)",
    steps: [
      ["01- EL DESPERTAR", "02. Diseña tu estilo de vida ideal"],
      ["Foco o Loco", "01. El modo ardilla"],
      ["Foco o Loco", "03. Tu Única Cosa"],
      ["Foco o Loco", "05. Tres y No Más"],
      ["De Sano a Anciano", "01. La regla del plato"],
    ],
  },
];

export const routeFor = (key: string | null | undefined) => ROUTES.find((r) => r.key === key);

export type Step = { lessonId: string; courseId: string; course: string; title: string; done: boolean };

/** Igual para todos y casi nunca cambia: se recuerda un minuto (y se olvida al editar cursos o lecciones). */
const findLesson = () => {
  const q = db.prepare(
    `SELECT l.id, l.course_id FROM lessons l JOIN courses c ON c.id = l.course_id
      WHERE c.title = ? AND l.title = ? AND l.published = 1 AND c.published = 1 LIMIT 1`
  );
  return { get: (course: string, title: string) => cached(`paso:${course}|${title}`, 60_000, () => q.get(course, title), ["lessons", "courses"]) };
};

/** Los pasos de la ruta que este alumno puede abrir, con los que ya ha hecho. */
export async function routeSteps(user: Pick<User, "id" | "role">, route: Route): Promise<Step[]> {
  const find = findLesson();
  const done = db.prepare("SELECT 1 FROM lesson_progress WHERE user_id = ? AND lesson_id = ?");
  // Los cinco pasos a la vez (antes uno detrás de otro: 15 viajes a la base de datos seguidos)
  const steps = await Promise.all(
    route.steps.map(async ([course, title]): Promise<Step | null> => {
      const l = (await find.get(course, title)) as { id: string; course_id: string } | undefined;
      if (!l) return null;
      const [ok, isDone] = await Promise.all([lessonCourseFor(user, l.id), done.get(user.id, l.id)]);
      return ok ? { lessonId: l.id, courseId: l.course_id, course, title, done: !!isDone } : null;
    }),
  );
  return steps.filter((x): x is Step => !!x);
}

/** Objetivo elegido: una clave de ROUTES, «none» (no quiere ruta) o null (aún no ha elegido). */
export async function goalOf(userId: string): Promise<string | null> {
  return (await db.prepare("SELECT goal FROM users WHERE id = ?").get(userId) as { goal: string | null } | undefined)?.goal ?? null;
}

export type NextLesson = { lessonId: string; courseId: string; course: string; title: string; video: string | null; cover: string | null };

/**
 * «Tu siguiente paso» cuando no hay ruta (o ya la acabó): la siguiente lección del último curso que
 * tocó; si no ha empezado ninguno, la primera que le queda del camino (los cursos por orden).
 */
export async function nextLessonFor(user: Pick<User, "id" | "role">): Promise<NextLesson | null> {
  const isAdmin = user.role === "admin";
  const open = isAdmin ? "1" : "c.published = 1 AND c.access = 'open'";
  const pending = `SELECT l.id AS lessonId, c.id AS courseId, c.title AS course, l.title, l.video_url AS video, c.cover
      FROM lessons l JOIN modules m ON m.id = l.module_id JOIN courses c ON c.id = l.course_id
     WHERE l.course_id = ? AND l.published = 1
       AND NOT EXISTS (SELECT 1 FROM lesson_progress p WHERE p.lesson_id = l.id AND p.user_id = ?)
     ORDER BY m.position, l.position LIMIT 1`;
  const [recent, path] = await Promise.all([
    db
      .prepare(
        `SELECT l.course_id AS id FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id JOIN courses c ON c.id = l.course_id
        WHERE p.user_id = ? AND ${open} GROUP BY l.course_id ORDER BY MAX(p.completed_at) DESC LIMIT 5`
      )
      .all(user.id) as Promise<{ id: string }[]>,
    db.prepare(`SELECT c.id FROM courses c WHERE ${open} ORDER BY c.position LIMIT 12`).all() as Promise<{ id: string }[]>,
  ]);
  const q = db.prepare(pending);
  for (const { id } of [...recent, ...path]) {
    const n = await q.get(id, user.id) as NextLesson | undefined;
    if (n && await lessonCourseFor(user, n.lessonId)) return n;
  }
  return null;
}
