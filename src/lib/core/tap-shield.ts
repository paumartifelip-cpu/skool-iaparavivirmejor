/**
 * Tapa la pantalla un momento con una capa transparente, solo en pantallas táctiles.
 * Con un doble toque (muy normal en personas mayores), el segundo toque caía en lo que aparece debajo
 * cuando la ventana se cierra o cambia la pregunta: contestaba la siguiente pregunta sin querer,
 * o se iba a otra página desde la barra de abajo (simulación «mayores», 17-12-2026).
 */
export function shieldTaps(ms = 500) {
  if (typeof document === "undefined" || !window.matchMedia("(pointer: coarse)").matches) return;
  const d = document.createElement("div");
  d.setAttribute("aria-hidden", "true");
  d.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:transparent;touch-action:none";
  document.body.appendChild(d);
  setTimeout(() => d.remove(), ms);
}
