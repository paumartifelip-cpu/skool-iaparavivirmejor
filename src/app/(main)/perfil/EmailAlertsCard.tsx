"use client";

import { useOptimistic, useTransition } from "react";
import { setEmailAlerts } from "@/lib/auth/session-actions";

export default function EmailAlertsCard({ enabled }: { enabled: boolean }) {
  const [on, setOn] = useOptimistic(enabled);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !on;
    startTransition(async () => {
      setOn(next);
      await setEmailAlerts(next);
    });
  }

  return (
    <section className="rounded-2xl border border-line bg-white p-6 max-sm:p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold max-sm:hidden">Avisos por email</h2>
          <p className="mt-1 text-[14px] text-mute">
            Solo 3 avisos útiles: 15 min antes del Lunes de Skool, cuando te responden en Comunidad o cuando te retan en el juego.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          disabled={pending}
          onClick={toggle}
          className={`relative mt-1 h-[26px] w-[46px] max-sm:m-2 max-sm:scale-[1.3] max-sm:before:absolute max-sm:before:-inset-3 shrink-0 rounded-full transition disabled:opacity-60 ${on ? "bg-[#34c759]" : "bg-[#d1d1d6]"}`}
        >
          <span className={`absolute top-[2px] h-[22px] w-[22px] rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-[2px]"}`} />
        </button>
      </div>
    </section>
  );
}
