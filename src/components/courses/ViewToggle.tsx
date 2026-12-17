"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setCourseView } from "@/lib/courses/view-actions";

const OPTIONS = [
  { key: "ilustrada", label: "Ilustrada", icon: "▦", title: "Portadas con imagen y títulos creativos" },
  { key: "cine", label: "Cine", icon: "▶", title: "Portada destacada y filas de series para deslizar" },
  { key: "clasica", label: "Plan de estudios", icon: "☰", title: "Módulos, asignaturas y sesiones ordenados como un plan de estudios" },
] as const;

export default function ViewToggle({ view, dark = false }: { view: "ilustrada" | "clasica" | "cine"; dark?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  function choose(v: string) {
    start(async () => {
      await setCourseView(v);
      router.refresh();
    });
  }
  return (
    <div
      className={`inline-flex p-1 text-[14px] max-sm:flex max-sm:w-full ${dark ? "rounded-full bg-white/10 ring-1 ring-white/15" : "rounded-lg border border-line bg-white max-sm:rounded-full max-sm:border-0 max-sm:bg-black/[.06]"} ${pending ? "opacity-60" : ""}`} role="radiogroup" aria-label="Vista de los cursos">
      {OPTIONS.map((o) => (
        <button
          key={o.key}
          role="radio"
          aria-checked={view === o.key}
          title={o.title}
          onClick={() => view !== o.key && choose(o.key)}
          className={`flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 max-sm:min-h-10 max-sm:flex-1 max-sm:justify-center max-sm:px-2 max-sm:[font-size:15px] max-[319px]:whitespace-normal max-[319px]:text-center max-[319px]:leading-tight ${
            dark
              ? `rounded-full ${view === o.key ? "font-semibold" : "text-white/70 hover:bg-white/10 hover:text-white"}`
              : `rounded-md max-sm:rounded-full ${view === o.key ? "bg-[#202124] font-medium text-white max-sm:bg-white max-sm:text-ink max-sm:shadow-[0_1px_3px_rgba(0,0,0,.12)]" : "text-ink-2 hover:bg-page max-sm:hover:bg-transparent"}`
          }`}
          style={dark && view === o.key ? { background: "#fff", color: "#070a17" } : undefined}
        >
          <span aria-hidden className="max-sm:hidden">{o.icon}</span>
          {o.label}
        </button>
      ))}
    </div>
  );
}
