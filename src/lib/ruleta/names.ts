/** «  José-María  PÉREZ » y «perez jose maria» son el mismo nombre: sin tildes, sin signos y sin contar el orden. */
const words = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort();

/** ¿Se pasa de uno a otro cambiando, quitando o poniendo una sola letra? */
function oneLetter(a: string, b: string) {
  if (a.length > b.length) [a, b] = [b, a];
  if (b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(a.length === b.length ? i + 1 : i) === b.slice(i + 1);
}

/** Nombres iguales o casi (Pau, 25-12-2026): da igual el orden, las tildes, los espacios y una letra de diferencia. Con otro apellido ya es otro nombre. */
export function sameName(a: string, b: string) {
  const [x, y] = [words(a), words(b)];
  if (x.join("") === y.join("")) return true;
  if (x.length !== y.length) return oneLetter(x.join(""), y.join(""));
  const rest = [...y];
  const left = x.filter((w) => {
    const i = rest.indexOf(w);
    if (i >= 0) rest.splice(i, 1);
    return i < 0;
  });
  return left.length === 1 && oneLetter(left[0], rest[0]);
}
