"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Capa de la ficha de una serie: se cierra con Esc, con la X o pulsando fuera. */
export default function SeriesModalShell({ closeHref, children }: { closeHref: string; children: React.ReactNode }) {
  const router = useRouter();
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && router.push(closeHref, { scroll: false });
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [router, closeHref]);
  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-black/75 px-2 py-6 max-sm:bg-[#181818] max-sm:p-0 md:py-10"
      onClick={(e) => e.target === e.currentTarget && router.push(closeHref, { scroll: false })}
      role="dialog"
      aria-modal="true"
    >
      {children}
    </div>
  );
}
