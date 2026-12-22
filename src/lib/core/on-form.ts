import type { FormEvent } from "react";

/**
 * Para los formularios que se escriben a mano: `<form onSubmit={onForm(guardar)}>` en vez de `action={guardar}`.
 * Con `action`, React vacía el formulario al terminar aunque haya dado error, y se perdía lo escrito.
 */
export const onForm = (fn: (form: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  fn(new FormData(e.currentTarget));
};
