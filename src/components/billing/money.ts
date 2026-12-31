/** «$59» o «59 €» (sin decimales si no hace falta). */
export function money(cents: number, currency: string) {
  const n = cents / 100;
  const s = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",");
  return currency.toLowerCase() === "usd" ? `$${s}` : currency.toLowerCase() === "eur" ? `${s} €` : `${s} ${currency.toUpperCase()}`;
}
