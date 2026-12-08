"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setCourseView } from "@/lib/courses/view-actions";

const OPTIONS = [
  { key: "cine", label: "Cine", icon: "▶", title: "Portada destacada y filas de series para deslizar" },
  { key: "ilustrada", label: "Ilustrada", icon: "▦", title: "Portadas con imagen y títulos creativos" },
  { key: "clasica", label: "Máster", icon: "☰", title: "Plan de estudios: módulos, asignaturas y sesiones con títulos de máster" },
  { key: "mosaico", label: "Mosaico", icon: "⊞", title: "Todas las portadas a pantalla completa, con buscador" },
] as const;

export default function ViewToggle({ view, dark = false }: { view: "ilustrada" | "clasica" | "cine" | "mosaico"; dark?: boolean }) {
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
      className={`inline-flex p-1 text-[14px] ${dark ? "rounded-full bg-white/10 ring-1 ring-white/15" : "rounded-lg border border-line bg-white"} ${pending ? "opacity-60" : ""}`} role="radiogroup" aria-label="Vista de los cursos">
      {OPTIONS.map((o) => (
        <button
          key={o.key}
          role="radio"
          aria-checked={view === o.key}
          title={o.title}
          onClick={() => view !== o.key && choose(o.key)}
          className={`flex items-center gap-1.5 px-3 py-1.5 ${
            dark
              ? `rounded-full ${view === o.key ? "font-semibold" : "text-white/70 hover:bg-white/10 hover:text-white"}`
              : `rounded-md ${view === o.key ? "bg-[#202124] font-medium text-white" : "text-ink-2 hover:bg-page"}`
          }`}
          style={dark && view === o.key ? { background: "#fff", color: "#070a17" } : undefined}
        >
          <span aria-hidden>{o.icon}</span>
          {o.label}
        </button>
      ))}
    </div>
  );
}
