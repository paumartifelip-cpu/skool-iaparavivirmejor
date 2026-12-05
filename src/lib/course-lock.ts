/** Textos de por qué un curso está cerrado. Sirve en el servidor y en el navegador. */
export type Lockable = { access: string; min_level: number; unlock_days?: number | null };

export function lockLabel(c: Lockable, short = false): string {
  if (c.access === "level") return short ? `Nivel ${c.min_level}` : `Se desbloquea en el nivel ${c.min_level}`;
  if (c.access === "time") {
    const d = c.unlock_days ?? 0;
    return short ? `Día ${d}` : `Se abre a los ${d} ${d === 1 ? "día" : "días"} de entrar`;
  }
  return short ? "Privado" : "Curso privado";
}
