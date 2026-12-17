"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import SearchRow from "@/components/layout/SearchParts";
import { useEgg } from "@/components/layout/EasterEggs";
import { SearchIcon } from "@/components/ui/icons";
import { rain, sounds } from "@/lib/core/fx";
import { buildIndex, rank, type Hit, type Index, type Item } from "@/lib/search/engine";

type Found = Hit & { text?: string };

// La lista de la escuela se pide una vez y vale unos minutos, aunque cambies de página. `who`: administrador o alumno, Aventura o Master.
let saved: { who: string; at: number; index: Promise<Index> } | null = null;
function loadIndex(who: string): Promise<Index> {
  if (saved && saved.who === who && Date.now() - saved.at < 5 * 60_000) return saved.index;
  const index = fetch("/api/buscar").then(async (r) => {
    if (!r.ok) throw new Error(String(r.status));
    return buildIndex((await r.json()) as Item[]);
  });
  const mine = { who, at: Date.now(), index };
  saved = mine;
  index.catch(() => {
    if (saved === mine) saved = null; // sin conexión: se vuelve a intentar a la próxima
  });
  return index;
}

/** Mientras escribes: primero lo que coincide por su nombre y, detrás, lo que sale dentro de las clases (así nada se mueve de sitio). */
function suggestions(index: Index | null, q: string, inside: Found[]): Found[] {
  if (!index || q.trim().length < 2) return [];
  const names = rank(index, q, 7);
  const sure = names.length > 0 && names[0].full && names[0].score >= 0.62;
  const list: Found[] = names.slice(0, sure ? 7 : 4);
  const seen = new Set(list.map((h) => h.item.h));
  return [...list, ...inside.filter((h) => !seen.has(h.item.h))].slice(0, 8);
}

export default function SearchBox({ who, autoFocus = false }: { who: string; autoFocus?: boolean }) {
  const q = useSearchParams().get("q") ?? "";
  return <Box key={q} q={q} who={who} autoFocus={autoFocus} />;
}

function Box({ q, who, autoFocus }: { q: string; who: string; autoFocus: boolean }) {
  const router = useRouter();
  const egg = useEgg();
  const id = useId();
  const box = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(q);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [index, setIndex] = useState<Index | null>(null);
  const [inside, setInside] = useState<{ q: string; hits: Found[] }>({ q: "", hits: [] });

  const typed = useDeferredValue(value);
  const asked = value.trim();
  const ready = inside.q === asked;
  const list = useMemo(() => suggestions(index, typed, inside.q === typed.trim() ? inside.hits : []), [index, typed, inside]);

  const prepare = () => void loadIndex(who).then(setIndex, () => {});

  // Dentro de las clases se busca al parar de escribir un momento
  useEffect(() => {
    if (!open || asked.length < 3 || ready) return;
    const stop = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/buscar?q=${encodeURIComponent(asked)}`, { signal: stop.signal })
        .then(async (r) => (r.ok ? ((await r.json()) as Found[]) : []))
        .then((hits) => setInside({ q: asked, hits }))
        .catch(() => !stop.signal.aborted && setInside({ q: asked, hits: [] }));
    }, 200);
    return () => {
      clearTimeout(t);
      stop.abort();
    };
  }, [asked, open, ready]);

  useEffect(() => {
    const away = (e: PointerEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, []);

  function leave() {
    setOpen(false);
    setActive(-1);
    input.current?.blur(); // en el móvil, recoge el teclado
  }
  function submit() {
    if (!asked) return;
    // Huevo: la respuesta a la gran pregunta.
    if (/^(42|el sentido de la vida|sentido de la vida|cual es el sentido de la vida\??|cuál es el sentido de la vida\??)$/i.test(asked)) {
      sounds.secret();
      rain(["🌌", "🪐", "✨", "🐬", "🧣"], 45, 3400);
      void egg("autoestopista");
    }
    const chosen = open && active >= 0 ? list[active] : undefined;
    leave();
    router.push(chosen ? chosen.item.h : `/search?q=${encodeURIComponent(asked)}`);
  }
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      setOpen(false);
      setActive(-1);
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && list.length) {
      e.preventDefault();
      setOpen(true);
      const n = list.length;
      const next = e.key === "ArrowDown" ? (active + 1 >= n ? -1 : active + 1) : active < 0 ? n - 1 : active - 1;
      setActive(next);
      if (next >= 0) document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
    }
  }

  const show = open && asked.length >= 2;
  return (
    <form
      ref={box}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      className="relative z-20 mx-auto max-w-[560px] flex-1"
    >
      <label className="flex h-10 max-sm:h-14 max-sm:bg-white max-sm:ring-1 max-sm:ring-line cursor-text items-center gap-2.5 rounded-full border border-transparent bg-black/[.05] px-4 text-mute transition focus-within:border-black/10 focus-within:bg-white focus-within:shadow-[0_2px_14px_rgba(0,0,0,.08)]">
        <SearchIcon className="h-5 w-5 shrink-0" />
        <input
          ref={input}
          name="q"
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => {
            setValue(e.target.value);
            setActive(-1);
            setOpen(true);
            if (!index) prepare();
          }}
          onFocus={() => {
            prepare();
            if (value !== q) setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Buscar"
          aria-label="Buscar"
          role="combobox"
          aria-expanded={show}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={show && active >= 0 ? `${id}-${active}` : undefined}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={100}
          enterKeyHint="search"
          className="search-input w-full min-w-0 bg-transparent text-[15px] text-ink placeholder:text-mute"
        />
        {value && (
          <button
            type="button"
            aria-label="Borrar"
            onClick={() => {
              setValue("");
              setActive(-1);
              input.current?.focus();
            }}
            className="-mr-2 grid h-8 w-8 max-sm:h-12 max-sm:w-12 max-sm:text-[23px] shrink-0 place-items-center rounded-full text-[18px] leading-none text-mute hover:bg-black/[.05]"
          >
            ×
          </button>
        )}
      </label>

      {show && (
        <div className="absolute inset-x-0 top-full mt-2 max-h-[min(70dvh,600px)] overflow-y-auto overscroll-contain rounded-3xl border border-black/[.08] bg-white p-2 shadow-[0_18px_50px_rgba(0,0,0,.16)]">
          <ul id={`${id}-lista`} role="listbox" aria-label="Resultados">
            {list.map((h, i) => (
              <li key={h.item.h} id={`${id}-${i}`} role="option" aria-selected={i === active}>
                <Link
                  href={h.item.h}
                  prefetch={false}
                  tabIndex={-1}
                  onClick={leave}
                  onPointerMove={(e) => e.pointerType === "mouse" && active !== i && setActive(i)}
                  className={`block rounded-2xl px-2 py-2 max-sm:min-h-[50px] max-sm:py-3 ${i === active ? "bg-black/[.05]" : ""}`}
                >
                  <SearchRow item={h.item} words={h.w} text={h.text} />
                </Link>
              </li>
            ))}
          </ul>
          {list.length > 0 ? (
            <button type="button" onClick={() => { setActive(-1); leave(); router.push(`/search?q=${encodeURIComponent(asked)}`); }} className="mt-1 block w-full truncate rounded-2xl px-4 py-2.5 max-sm:min-h-12 text-left text-[14px] font-medium text-accent hover:bg-black/[.04]">
              Ver todo lo de «{asked}»
            </button>
          ) : (
            <p className="px-4 py-3 text-[15px] text-mute" aria-live="polite">
              {index && (ready || asked.length < 3) ? `No encuentro nada con «${asked}». Prueba con otra palabra.` : "Buscando…"}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
