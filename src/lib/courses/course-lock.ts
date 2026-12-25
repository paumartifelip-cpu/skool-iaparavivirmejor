import { levelName } from "@/lib/rewards/levels";

/** Textos de por qué un curso está cerrado. Sirve en el servidor y en el navegador. */
export type Lockable = {
  access: string;
  min_level: number;
  unlock_days?: number | null;
  after_title?: string | null;
  premiere_at?: string | null;
};

/** «12 dic, 18:00» o «12 de diciembre a las 18:00», en hora de España. */
export function premiereText(iso: string | null | undefined, short = false): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return "pronto";
  const d = new Date(t);
  const tz = "Europe/Madrid";
  const day = d.toLocaleDateString("es-ES", short ? { day: "numeric", month: "short", timeZone: tz } : { day: "numeric", month: "long", timeZone: tz });
  const hour = d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: tz });
  return short ? `${day.replace(".", "")}, ${hour}` : `${day} a las ${hour}`;
}

export function lockLabel(c: Lockable, short = false): string {
  if (c.access === "muestra") return short ? "Para alumnos" : "Se abre cuando eres alumno";
  if (c.access === "level") return short ? levelName(c.min_level) : `Se desbloquea en el ${levelName(c.min_level)}`;
  if (c.access === "time") {
    const d = c.unlock_days ?? 0;
    return short ? `Día ${d}` : `Se abre a los ${d} ${d === 1 ? "día" : "días"} de entrar`;
  }
  if (c.access === "after") return short ? "Tras otro curso" : `Se abre al terminar «${c.after_title ?? "otro curso"}»`;
  if (c.access === "date") return short ? `Estreno ${premiereText(c.premiere_at, true)}` : `Se estrena el ${premiereText(c.premiere_at)}`;
  return short ? "Privado" : "Curso privado";
}
