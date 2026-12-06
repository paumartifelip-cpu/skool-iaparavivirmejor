import "server-only";
import { db } from "./db";

/**
 * El camino del juego (docs/juego-vuelta-al-mundo.md, 9.0): todo el juego en un solo camino, como un juego de niveles.
 * Cada parada se abre aprendiendo (lecciones acabadas o cursos terminados). Lo que se abre no se vuelve a cerrar.
 * El administrador lo ve todo abierto.
 */

export type StepId =
  | "mapa"
  | "carta"
  | "racha"
  | "personajes"
  | "tienda"
  | "tirada"
  | "retos"
  | "puzles"
  | "familias"
  | "ciudades"
  | "semana"
  | "divisiones"
  | "social"
  | "piques"
  | "temporada"
  | "equipo"
  | "pandillas"
  | "mundo";

type Step = { id: StepId; emoji: string; name: string; what: string; href: string; lessons?: number; courses?: number; color: string };

/** El orden manda: es el camino. Los números se pueden ajustar. */
export const PATH: Step[] = [
  { id: "mapa", emoji: "🌍", name: "La vuelta al mundo", what: "Ataca países respondiendo preguntas de los cursos", href: "/juego", color: "#2f6bff" },
  { id: "carta", emoji: "🪪", name: "Tu carta", what: "Tu carta de alumno, que mejora contigo", href: "/juego/carta", lessons: 1, color: "#c8a24a" },
  { id: "racha", emoji: "🔥", name: "La racha", what: "Cada día que aprendes o juegas, tu racha sube", href: "/juego", lessons: 3, color: "#ff6b00" },
  { id: "personajes", emoji: "🃏", name: "Personajes", what: "Lleva 5 personajes: sus habilidades te ayudan en el mapa", href: "/juego/personajes", courses: 1, color: "#bf5af2" },
  { id: "tienda", emoji: "🛒", name: "La tienda", what: "Cromos, sobres y ventajas con tus monedas", href: "/juego/tienda", lessons: 6, color: "#ffb400" },
  { id: "tirada", emoji: "🎲", name: "La tirada", what: "Tus cromos juegan cada día a las 20:00", href: "/juego/tirada", lessons: 9, color: "#2f7bff" },
  { id: "retos", emoji: "⚔️", name: "Retar a otros equipos", what: "Ataca países de otros equipos y róbaselos", href: "/juego", lessons: 12, color: "#ff453a" },
  { id: "puzles", emoji: "🧩", name: "Retos", what: "Pequeños retos para ganar premios", href: "/juego/retos", lessons: 15, color: "#0a84ff" },
  { id: "familias", emoji: "👨‍👩‍👧", name: "Las familias", what: "Tus cromos de la misma familia pagan más", href: "/juego/familias", lessons: 18, color: "#5b2be0" },
  { id: "ciudades", emoji: "🏙️", name: "Ciudades", what: "Compra ciudades en los países de tu equipo", href: "/juego/ciudad", lessons: 21, color: "#00c2a8" },
  { id: "semana", emoji: "⭐", name: "Tu semana", what: "Tu mejor once de la semana", href: "/juego/semana", lessons: 25, color: "#c9a227" },
  { id: "divisiones", emoji: "🏆", name: "Divisiones", what: "Sube de división compitiendo cada semana", href: "/juego/division", lessons: 30, color: "#ff9f0a" },
  { id: "social", emoji: "🤝", name: "Juega con tu equipo", what: "Regala repetidos y haz racha con un compañero", href: "/juego/personajes", lessons: 35, color: "#34c759" },
  { id: "piques", emoji: "⚡", name: "Cartas de pique", what: "Cartas para picar a otros alumnos", href: "/juego/piques", lessons: 40, color: "#ff3b6b" },
  { id: "temporada", emoji: "🌟", name: "La temporada", what: "Premios por subir de nivel en la temporada", href: "/juego/temporada", lessons: 45, color: "#ff2d55" },
  { id: "equipo", emoji: "🏅", name: "Tu Equipo", what: "La competición de equipos de la escuela", href: "/juego/equipo", lessons: 50, color: "#5b2be0" },
  { id: "pandillas", emoji: "👥", name: "Las pandillas", what: "Crea tu pandilla o únete a una", href: "/juego/pandillas", lessons: 60, color: "#34c759" },
  { id: "mundo", emoji: "🗺️", name: "El mundo de las pandillas", what: "Las pandillas se reparten el mundo", href: "/juego/mundo", lessons: 70, color: "#1fa37a" },
];
const BY_ID = new Map(PATH.map((s) => [s.id, s]));
/** Estas ya tienen su propia celebración (la del mapa o la de «¡Nuevo!» de antes): no se avisan dos veces. */
const VM_STEPS = new Set<StepId>(["racha", "tienda", "retos", "personajes", "social", "tirada", "familias", "piques", "ciudades", "pandillas"]);

export type PathStep = Step & { state: "open" | "next" | "locked"; need: string; left: number; total: number };

type Who = { id: string; role: string };

/** Lo que llevas aprendido: lecciones acabadas y cursos terminados (cada curso terminado da su cromo). */
export function learnedOf(userId: string) {
  const lessons = (db.prepare("SELECT COUNT(*) AS n FROM lesson_progress WHERE user_id = ?").get(userId) as { n: number }).n;
  const courses = (
    db.prepare("SELECT COUNT(*) AS n FROM user_cards u JOIN cards k ON k.id = u.card_id WHERE u.user_id = ? AND k.course_id IS NOT NULL").get(userId) as { n: number }
  ).n;
  return { lessons, courses };
}

const needText = (s: Step) =>
  s.courses ? (s.courses === 1 ? "Termina tu primer curso" : `Termina ${s.courses} cursos`) : s.lessons ? `${s.lessons} ${s.lessons === 1 ? "lección" : "lecciones"}` : "Desde el principio";

/** Lo de antes que ya estaba abierto se queda abierto (nadie pierde lo que usaba). */
function legacyOpen(userId: string): Set<StepId> {
  const out = new Set<StepId>();
  const codes = new Set((db.prepare("SELECT code FROM vm_unlocks WHERE user_id = ?").all(userId) as { code: string }[]).map((r) => r.code));
  const map: Record<string, StepId> = { racha: "racha", tienda: "tienda", retos: "retos", personajes: "personajes", social: "social" };
  for (const [code, id] of Object.entries(map)) if (codes.has(code)) out.add(id);
  if (db.prepare("SELECT 1 FROM gang_members WHERE user_id = ?").get(userId)) {
    out.add("pandillas");
    out.add("mundo");
  }
  return out;
}

/** El camino de un alumno, con lo abierto, la siguiente parada y lo que falta. */
export function pathOf(user: Who): PathStep[] {
  const admin = user.role === "admin";
  const { lessons, courses } = learnedOf(user.id);
  const saved = new Set((db.prepare("SELECT step FROM path_open WHERE user_id = ?").all(user.id) as { step: StepId }[]).map((r) => r.step));
  const first = saved.size === 0;
  const legacy = first ? legacyOpen(user.id) : new Set<StepId>();
  const add = db.prepare("INSERT OR IGNORE INTO path_open (user_id, step) VALUES (?, ?)");
  const notify = db.prepare("INSERT OR IGNORE INTO game_notices (user_id, code, emoji, title, text, href) VALUES (?, ?, ?, ?, ?, ?)");
  let nextGiven = false;
  return PATH.map((s) => {
    const reached = s.courses ? courses >= s.courses : lessons >= (s.lessons ?? 0);
    const open = admin || saved.has(s.id) || reached || legacy.has(s.id);
    if (open && !admin && !saved.has(s.id)) {
      add.run(user.id, s.id);
      // Aviso de lo nuevo (no la primera vez, para no llenar de avisos a quien ya llevaba tiempo)
      if (!first && !VM_STEPS.has(s.id)) notify.run(user.id, `path:${s.id}`, s.emoji, `🔓 ¡Nuevo en el juego! ${s.name}`, s.what, s.href);
    }
    const total = s.courses ?? s.lessons ?? 0;
    const have = s.courses ? courses : lessons;
    const state = open ? "open" : !nextGiven ? ((nextGiven = true), "next") : "locked";
    return { ...s, state, need: needText(s), left: Math.max(0, total - have), total } as PathStep;
  });
}

export const pathIsOpen = (user: Who, id: StepId) => pathOf(user).find((s) => s.id === id)!.state === "open";

/** Si esa parada aún está cerrada, la devuelve (para enseñar el candado); si está abierta, null. */
export function pathGate(user: Who, id: StepId): PathStep | null {
  const s = pathOf(user).find((x) => x.id === id)!;
  return s.state === "open" ? null : s;
}

export const stepOf = (id: StepId) => BY_ID.get(id)!;
