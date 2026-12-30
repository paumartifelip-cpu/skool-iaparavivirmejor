/** Qué clases se han abierto. Se guarda solo en el móvil de cada persona: esta web no pide ni guarda datos de nadie. */
const key = (slug: string) => `gratis:${slug}`;

export function read(slug: string) {
  try {
    return localStorage.getItem(key(slug)) ?? "";
  } catch {
    return "";
  }
}

export function mark(slug: string, n: number) {
  try {
    const all = new Set(read(slug).split(",").filter(Boolean).map(Number)).add(n);
    localStorage.setItem(key(slug), [...all].sort((a, b) => a - b).join(","));
  } catch {
    // Navegación privada sin memoria: no pasa nada, solo no se marca
  }
}

export function subscribe(fn: () => void) {
  addEventListener("storage", fn);
  return () => removeEventListener("storage", fn);
}
