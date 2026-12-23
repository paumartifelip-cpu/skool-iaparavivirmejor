/**
 * Guardar cosas pequeñas en este navegador sin que nada se rompa: algunos navegadores (los que van dentro de otras apps,
 * el modo privado antiguo, «bloquear todas las cookies» o el disco lleno) lanzan un error solo con mirar aquí,
 * y eso paraba el pago, la entrada y los sonidos. Si no se puede, se sigue como si no hubiera nada guardado.
 */
type Where = "local" | "session";
const at = (w: Where) => (w === "session" ? window.sessionStorage : window.localStorage);

export const store = {
  get(key: string, where: Where = "local"): string | null {
    try {
      return at(where).getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string, where: Where = "local") {
    try {
      at(where).setItem(key, value);
    } catch {}
  },
  del(key: string, where: Where = "local") {
    try {
      at(where).removeItem(key);
    } catch {}
  },
};
