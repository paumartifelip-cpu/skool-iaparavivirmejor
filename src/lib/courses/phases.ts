/**
 * Las fases de la escuela, como en un máster. Es la única fuente del orden: la usan el Plan de estudios (con `master`),
 * la vista Ilustrada (con `fun`, lo mismo dicho más fácil), la vista Cine y el recorrido de bienvenida.
 * Cada fase junta uno o varios apartados (la «fila» de cada curso, en su orden). Un apartado nuevo que no esté aquí sale en la última.
 */
export type Phase = {
  key: string;
  master: { label: string; title: string; summary: string };
  fun: { label: string; title: string; summary: string };
  shelves: string[];
};

export const PHASES: Phase[] = [
  {
    key: "bienvenida",
    master: { label: "Antes de empezar", title: "Bienvenida", summary: "Cómo funciona la escuela y qué vas a conseguir." },
    fun: { label: "Antes de nada", title: "Bienvenida", summary: "Cómo funciona la escuela. Empieza por aquí." },
    shelves: ["Bienvenida"],
  },
  {
    key: "tronco",
    master: { label: "Fase 1", title: "Tronco común", summary: "Los cinco cursos del camino, en orden: la columna vertebral del programa." },
    fun: { label: "Paso 1", title: "El camino", summary: "Cinco cursos, en orden. Son la base de todo." },
    shelves: ["El camino"],
  },
  {
    key: "fundamentos",
    master: { label: "Fase 2", title: "Fundamentos", summary: "Lo básico de la IA, para que todos partan del mismo punto." },
    fun: { label: "Paso 2", title: "IA básica", summary: "Todo lo básico de la IA, tan fácil que lo entiende tu abuela." },
    shelves: ["IA básica"],
  },
  {
    key: "herramientas",
    master: { label: "Fase 3", title: "Herramientas", summary: "Las tres grandes inteligencias artificiales, una a una." },
    fun: { label: "Paso 3", title: "Conoce a tus ayudantes", summary: "Primero ChatGPT, después Gemini y después Claude." },
    shelves: ["ChatGPT", "Gemini", "Claude"],
  },
  {
    key: "avanzado",
    master: { label: "Fase 4", title: "Nivel avanzado", summary: "Un paso más allá con la IA." },
    fun: { label: "Paso 4", title: "IA avanzada", summary: "Un paso más, para sacarle todo el jugo." },
    shelves: ["IA avanzada"],
  },
  {
    key: "especialidades",
    master: { label: "Fase 5", title: "Especialidades", summary: "Elige las que encajen con tu objetivo: no hace falta hacerlas todas." },
    fun: { label: "Paso 5", title: "Elige tu superpoder", summary: "Haz solo lo que más te interese." },
    shelves: ["Monetización", "Audiovisual", "Redes sociales", "Ventas", "Diseño", "Automatizaciones"],
  },
  {
    key: "aparte",
    master: { label: "Aparte", title: "Seminarios y recursos", summary: "Las clases en directo de cada lunes, la Biblioteca y las aplicaciones." },
    fun: { label: "Cuando quieras", title: "Y además…", summary: "Las clases de los lunes, la Biblioteca y las apps." },
    shelves: ["Lunes de Skool", "Biblioteca", "Apps"],
  },
];

/** La fase de un apartado (los que no conoce van a la última, «aparte»). */
export const phaseOf = (shelf: string): Phase => PHASES.find((p) => p.shelves.includes(shelf)) ?? PHASES[PHASES.length - 1];

const ORDER = PHASES.flatMap((p) => p.shelves);
/** El puesto de un apartado en la escuela, para ordenar (los nuevos, al final). */
export const shelfRank = (shelf: string) => (ORDER.indexOf(shelf) + 1 || ORDER.length + 1) - 1;

/** El dibujo de cada apartado (recorrido y lista de cursos del móvil). Uno nuevo sale con 📚. */
export const SHELF_EMOJI: Record<string, string> = {
  Bienvenida: "👋",
  "El camino": "🧭",
  "Lunes de Skool": "📺",
  "IA básica": "🌱",
  ChatGPT: "💬",
  Gemini: "✨",
  Claude: "🧡",
  "IA avanzada": "🧠",
  Monetización: "💰",
  Audiovisual: "🎬",
  "Redes sociales": "📣",
  Ventas: "🤝",
  Diseño: "🎨",
  Automatizaciones: "⚙️",
  Biblioteca: "📖",
  Apps: "📱",
};
