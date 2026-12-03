"use client";

import { useActionState } from "react";
import { loginAction } from "@/lib/actions";
import { btnPrimary, inputCls } from "@/components/Modal";

export default function LoginForm() {
  const [error, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input name="email" type="email" required placeholder="Email" autoComplete="email" className={inputCls} />
      <input name="password" type="password" required placeholder="Contraseña" autoComplete="current-password" className={inputCls} />
      {error && <p className="text-sm text-badge">{error}</p>}
      <button disabled={pending} className={`${btnPrimary} mt-2 w-full`}>
        {pending ? "Entrando…" : "Iniciar sesión"}
      </button>
    </form>
  );
}
