/**
 * La inicial de un nombre para su círculo. Por letras de verdad (no por mitades de emoji): si el nombre empieza
 * por un emoji, «name[0]» daba medio emoji, que el servidor y el navegador pintan distinto (y la página se repintaba entera).
 */
export function initial(name: string | null | undefined): string {
  const first = [...(name ?? "").trim()][0];
  return first ? first.toUpperCase() : "?";
}
