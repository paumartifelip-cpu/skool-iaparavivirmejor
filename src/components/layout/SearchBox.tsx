"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { rain, sounds } from "@/lib/core/fx";
import { useEgg } from "@/components/layout/EasterEggs";
import { SearchIcon } from "@/components/ui/icons";

export default function SearchBox() {
  const router = useRouter();
  const egg = useEgg();
  const q = useSearchParams().get("q") ?? "";
  return (
    <form
      key={q}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const v = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        if (!v) return;
        // Huevo: la respuesta a la gran pregunta.
        if (/^(42|el sentido de la vida|sentido de la vida|cual es el sentido de la vida\??|cuál es el sentido de la vida\??)$/i.test(v)) {
          sounds.secret();
          rain(["🌌", "🪐", "✨", "🐬", "🧣"], 45, 3400);
          void egg("autoestopista");
        }
        router.push(`/search?q=${encodeURIComponent(v)}`);
      }}
      className="mx-auto flex h-10 max-w-[560px] flex-1 items-center gap-2.5 rounded-full bg-black/[.05] px-4 text-mute transition focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(0,113,227,.15)] focus-within:ring-1 focus-within:ring-accent/40"
    >
      <SearchIcon />
      <input name="q" defaultValue={q} placeholder="Buscar" className="w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-mute" />
    </form>
  );
}
