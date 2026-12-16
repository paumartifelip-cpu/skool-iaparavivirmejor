/**
 * El móvil del perfil (opcional), tal como lo escribe la gente, pasado a lo que pide wa.me: prefijo y número, solo cifras.
 * «» = lo ha dejado vacío. null = no parece un móvil. Sin prefijo, se entiende que es de España.
 */
export function cleanPhone(raw: string): string | null {
  const t = raw.trim();
  if (!t) return "";
  if (/[^\d\s+().\-/]/.test(t)) return null;
  const intl = /^(\+|00)/.test(t);
  const d = t.replace(/\D/g, "").replace(/^00/, "");
  if (/^[67]\d{8}$/.test(d) && !intl) return `34${d}`;
  if (/^34/.test(d)) return /^34[67]\d{8}$/.test(d) ? d : null;
  return intl && /^[1-9]\d{7,14}$/.test(d) ? d : null;
}

/** Cómo se enseña en la casilla: «+34 612 345 678», o con el + delante si es de otro país. */
export const showPhone = (d: string | null) => (!d ? "" : d.replace(/^34(\d{3})(\d{3})(\d{3})$/, "+34 $1 $2 $3").replace(/^(\d)/, "+$1"));
