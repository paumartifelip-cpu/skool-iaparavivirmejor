/** Prueba gratis (enlaces de 7 días y 1 mes): cuántos días le quedan y cómo decirlo. Sirve en servidor y en el navegador. */
export function trialDaysLeft(until: string | null | undefined, now = Date.now()): number {
  if (!until) return 0;
  const end = Date.parse(until.replace(" ", "T") + (/[zZ+]/.test(until) ? "" : "Z"));
  return Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / 864e5)) : 0;
}
/** Plan pagado en Skool: el último día que entra («28 de abril de 2027», hora de España). trial_until son las 24:00 de ese día. */
const fin = (until: string) => Date.parse(until.replace(" ", "T") + (/[zZ+]/.test(until) ? "" : "Z")) - 1000;
export const planDia = (until: string, year = true) => new Date(fin(until)).toLocaleDateString("es-ES", { day: "numeric", month: "long", ...(year && { year: "numeric" }), timeZone: "Europe/Madrid" });
const diaEs = (t: number) => Date.parse(new Date(t).toLocaleDateString("en-CA", { timeZone: "Europe/Madrid" }) + "T00:00:00Z");
/** Días de calendario que faltan para ese último día (0 = acaba hoy; negativo = ya acabó). */
export const planDaysLeft = (until: string, now = Date.now()) => Math.round((diaEs(fin(until)) - diaEs(now)) / 864e5);
/** Desde cuántos días antes se le avisa y sale el botón para escribir a Pau (Pau, 2-1-2027). */
export const PLAN_AVISO = 15;
export const planCuando = (n: number) => (n <= 0 ? "Es hoy." : n === 1 ? "Queda 1 día." : `Quedan ${n} días.`);
export const trialLeftText = (days: number) => (days <= 0 ? "Tu prueba gratis ha terminado" : days === 1 ? "Te queda 1 día gratis" : `Te quedan ${days} días gratis`);
