/** Prueba gratis (enlaces de 7 días y 1 mes): cuántos días le quedan y cómo decirlo. Sirve en servidor y en el navegador. */
export function trialDaysLeft(until: string | null | undefined, now = Date.now()): number {
  if (!until) return 0;
  const end = Date.parse(until.replace(" ", "T") + (/[zZ+]/.test(until) ? "" : "Z"));
  return Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / 864e5)) : 0;
}
export const trialLeftText = (days: number) => (days <= 0 ? "Tu prueba gratis ha terminado" : days === 1 ? "Te queda 1 día gratis" : `Te quedan ${days} días gratis`);
