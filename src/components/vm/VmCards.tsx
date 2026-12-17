"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { FILA, FILA_ITEM } from "@/components/game/fila";
import Go from "@/components/ui/Go";
import { EmojiIcon } from "@/components/ui/EmojiText";
import SubHead from "@/components/ui/SubHead";
import { useSub } from "@/components/ui/use-sub";
import { vmSetSquad } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { KIND_COLOR, KIND_EMOJI, KIND_HINT, KIND_NAME, sentence, TIER_ORDER, TIERS, type AbilityKind, type Tier } from "@/lib/game/vm-rules";

export type CardView = {
  id: string;
  name: string;
  image: string | null;
  tier: Tier;
  have: boolean;
  /** Personaje exclusivo de temporada: no sale en sobres ni en la tienda. */
  exclusive?: boolean;
  ability: string;
  kind: AbilityKind;
  text: string;
  beatenBy: string | null;
  /** Cuánto vale de verdad (precio de su forma y fuerza): elige el mejor de cada habilidad. */
  worth?: number;
};

type Owned = "todos" | "tengo" | "faltan";

const POS = "50% 30%";
const RANK: Record<Tier, number> = { oro: 3, plata: 2, comun: 1 };
const KINDS = Object.keys(KIND_NAME) as AbilityKind[];

const ring = (t: Tier) =>
  t === "oro" ? "ring-2 ring-[#ffd60a] shadow-[0_0_30px_-8px_rgba(255,214,10,.6)]" : t === "plata" ? "ring-2 ring-[#c9d4e2]/70" : "ring-1 ring-white/15";

/** El mismo marco, solo en el móvil (allí la tarjeta del equipo es solo la imagen). Sin brillo: menos ruido. */
const ringMovil = (t: Tier) => (t === "oro" ? "max-sm:ring-2 max-sm:ring-[#ffd60a]" : t === "plata" ? "max-sm:ring-2 max-sm:ring-[#c9d4e2]/70" : "max-sm:ring-1 max-sm:ring-white/15");

/** Mejores primero: por forma (Oro, Plata, Normal) y luego por nombre. */
const byBest = (a: CardView, b: CardView) => RANK[b.tier] - RANK[a.tier] || a.name.localeCompare(b.name, "es");

export type SlotView = { id: string; emoji: string; text: string; href: string; open: boolean };

/**
 * Tus personajes: tu equipo (solo cuentan sus habilidades) y tu colección.
 * Empiezas con 1 hueco; los demás salen con candado y se abren en partes distintas del juego.
 * Se puede tocar (el «+» de un hueco abre la lista para elegir, cada titular se cambia o se quita)
 * o arrastrar: un personaje de tu colección a un hueco, o un titular a otro hueco para cambiarlos de sitio.
 * Con el dedo, se mantiene pulsado un momento y luego se arrastra (así la página sigue bajando con normalidad).
 * «Equipo recomendado» pone tus mejores sin repetir habilidad.
 */
export default function VmCards({ cards, activeIds, slots }: { cards: CardView[]; activeIds: string[]; slots: SlotView[] }) {
  const size = slots.filter((s) => s.open).length;
  const locked = slots.filter((s) => !s.open);
  const router = useRouter();
  const [squad, setSquad] = useState<string[]>(activeIds);
  const [picker, setPicker] = useState<number | null>(null); // hueco que se está eligiendo
  const [sel, setSel] = useState<string | null>(null); // ficha abierta
  const [owned, setOwned] = useState<Owned>("todos");
  const [kind, setKind] = useState<AbilityKind | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // Arrastrar y soltar: qué personaje va en la mano, dónde está el dedo y sobre qué hueco
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; over: number | null } | null>(null);
  // En el móvil se empieza por los tuyos (lo que falta, en «Me faltan» o «Todos»)
  const hasAny = cards.some((c) => c.have);
  useEffect(() => {
    if (!hasAny || !window.matchMedia("(max-width: 639px)").matches) return;
    const t = setTimeout(() => setOwned("tengo"), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const noClick = useRef(false); // tras soltar, el clic que llega después no abre la ficha

  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const mine = useMemo(() => cards.filter((c) => c.have).sort(byBest), [cards]);
  const team = squad.map((id) => byId.get(id)).filter((c): c is CardView => !!c);
  const inTeam = new Set(squad);
  const card = sel ? byId.get(sel) ?? null : null;

  // Si dos titulares tienen la misma habilidad, solo suma el más fuerte (el que va primero por forma)
  const shadowed = useMemo(() => {
    const out = new Map<string, string>();
    const seen = new Map<string, CardView>();
    for (const c of [...team].sort(byBest)) {
      const first = seen.get(c.ability);
      if (first) out.set(c.id, first.name);
      else seen.set(c.ability, c);
    }
    return out;
  }, [team]);

  // Equipo recomendado: los mejores sin repetir habilidad
  const recommended = useMemo(() => {
    const out: string[] = [];
    const used = new Set<string>();
    for (const c of [...mine].sort((a, b) => (b.worth ?? 0) - (a.worth ?? 0) || byBest(a, b))) {
      if (used.has(c.ability)) continue;
      used.add(c.ability);
      out.push(c.id);
      if (out.length === size) break;
    }
    return out;
  }, [mine, size]);
  const isRecommended = recommended.length > 0 && recommended.length === squad.length && recommended.every((id) => inTeam.has(id));

  useEffect(() => {
    if (!sel && picker === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setSel(null);
      setPicker(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [sel, picker]);

  function save(next: string[], done?: string) {
    const prev = squad;
    setMsg(null);
    setSquad(next);
    sounds.pop();
    start(async () => {
      try {
        const res = await vmSetSquad(next);
        setSquad(res.active);
        if (done) setMsg(done);
        router.refresh();
      } catch (e) {
        setSquad(prev);
        sounds.wrong();
        setMsg((e as Error).message);
      }
    });
  }

  /** Pone un personaje en un hueco: si ya estaba en el equipo, se cambian de sitio; si el hueco tiene a otro, lo sustituye. */
  function put(id: string, slot: number) {
    const next = [...squad];
    const at = next.indexOf(id);
    if (at !== -1) {
      if (slot < next.length) [next[at], next[slot]] = [next[slot], next[at]];
    } else if (slot < next.length) next[slot] = id;
    else if (next.length < size) next.push(id);
    else return;
    setPicker(null);
    setSel(null);
    if (next.join() === squad.join()) return; // lo ha soltado donde ya estaba
    save(next, `${byId.get(id)?.name} está en tu equipo.`);
  }
  function remove(id: string) {
    setSel(null);
    save(
      squad.filter((x) => x !== id),
      `${byId.get(id)?.name} sale del equipo.`,
    );
  }

  /** El hueco que hay bajo el dedo (o null). */
  function slotAt(x: number, y: number): number | null {
    const el = document.elementFromPoint(x, y)?.closest("[data-slot]");
    return el ? Number(el.getAttribute("data-slot")) : null;
  }

  /** Empieza a arrastrar: con ratón al mover un poco; con el dedo, al mantener pulsado. */
  function press(e: React.PointerEvent, id: string) {
    if (pending || e.button !== 0 || size === 0) return;
    const touch = e.pointerType !== "mouse";
    if (!touch) e.preventDefault(); // con ratón, que no se seleccione texto al arrastrar (el clic sigue llegando)
    const sx = e.clientX;
    const sy = e.clientY;
    let x = sx;
    let y = sy;
    let on = false;
    let raf = 0;
    const begin = () => {
      on = true;
      noClick.current = true;
      setDrag({ id, x, y, over: slotAt(x, y) });
      try {
        navigator.vibrate?.(12);
      } catch {}
      // Si el dedo está cerca del borde de la pantalla, la página se mueve sola
      const tick = () => {
        // Arriba está la cabecera (y en el móvil, abajo, las pestañas): la zona que mueve la página empieza después
        const small = window.innerWidth < 768;
        const top = small ? 140 : 170;
        const bottom = window.innerHeight - (small ? 150 : 90);
        if (y < top) window.scrollBy(0, -Math.ceil((top - y) / 5));
        else if (y > bottom) window.scrollBy(0, Math.ceil((y - bottom) / 5));
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const timer = touch ? window.setTimeout(begin, 260) : 0;
    const move = (ev: PointerEvent) => {
      x = ev.clientX;
      y = ev.clientY;
      if (!on) {
        const d = Math.hypot(x - sx, y - sy);
        if (touch) {
          if (d > 10) end(false); // se mueve antes de tiempo: quiere bajar la página
        } else if (d > 6) begin();
        return;
      }
      setDrag((p) => p && { ...p, x, y, over: slotAt(x, y) });
    };
    // Mientras se arrastra con el dedo, la página no se desplaza
    const block = (ev: TouchEvent) => {
      if (on) ev.preventDefault();
    };
    const end = (drop: boolean) => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("touchmove", block);
      if (on) {
        const over = slotAt(x, y);
        setDrag(null);
        if (drop && over !== null) put(id, over);
        setTimeout(() => (noClick.current = false), 50);
      }
      on = false;
    };
    const up = () => end(true);
    const cancel = () => end(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("touchmove", block, { passive: false });
  }
  const dragProps = (id: string) => ({
    onPointerDown: (e: React.PointerEvent) => press(e, id),
    onClickCapture: (e: React.MouseEvent) => {
      if (noClick.current) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
    style: { WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" } as React.CSSProperties,
  });
  const dragged = drag ? byId.get(drag.id) ?? null : null;

  // Móvil: arriba tu equipo; la colección, en su propia pantalla (?ver=coleccion) detrás de una fila
  const [ver, openVer, closeVer] = useSub("ver");
  const inCol = ver === "coleccion";

  const shown = cards
    .filter((c) => (owned === "tengo" ? c.have : owned === "faltan" ? !c.have : true))
    .filter((c) => !kind || c.kind === kind);

  return (
    <div className="space-y-10 max-sm:space-y-6">
      {inCol && <SubHead dark back="Mi equipo" title="Tu colección" sub={`Tienes ${mine.length} de ${cards.length}`} onBack={closeVer} />}

      {/* ---------- Tu equipo ---------- */}
      <section data-tour-spot="pj-equipo" className={`${inCol ? "max-sm:hidden" : ""} rounded-[28px] bg-white/[.045] p-5 ring-1 ring-white/12 max-sm:rounded-none max-sm:bg-transparent max-sm:p-0 max-sm:ring-0 sm:p-7`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[.18em] text-[#5eb0ff] max-sm:hidden">Tu equipo</p>
            <h2 className="mt-1 text-[24px] font-semibold tracking-[-0.02em] max-sm:mt-0 max-sm:!text-[17px] max-sm:font-normal max-sm:tracking-normal">
              {team.length === 0 ? (size === 1 ? "Elige a tu titular" : `Elige a tus ${size} titulares`) : `${team.length} de ${size} ${size === 1 ? "titular" : "titulares"}`}
            </h2>
            <p className="mt-1 text-[14px] text-white/55 max-sm:hidden">Solo cuentan las habilidades de los que lleves aquí. Toca un hueco para elegir, o arrastra un personaje de tu colección hasta un hueco.</p>
          </div>
          {mine.length > 0 && !isRecommended && (
            <button
              type="button"
              disabled={pending}
              onClick={() => save(recommended, "Listo: tus mejores personajes, sin repetir habilidad.")}
              className="max-sm:min-h-12 max-sm:w-full max-sm:!bg-[#0a72ef] max-sm:!text-[17px] max-sm:!text-white max-sm:!shadow-none vm-white rounded-full px-5 py-2.5 text-[14px] font-semibold transition hover:scale-[1.03] disabled:opacity-50"
            >
              <span className="max-sm:hidden">Equipo recomendado</span>
              <span className="sm:hidden">Poner mis mejores</span>
            </button>
          )}
        </div>

        <div className={`mt-5 grid gap-3 max-sm:mt-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5 ${FILA}`}>
          {Array.from({ length: size }, (_, i) => {
            const c = team[i];
            if (!c)
              return (
                <button
                  key={`hueco-${i}`}
                  type="button"
                  data-slot={i}
                  disabled={pending}
                  onClick={() => (mine.length > team.length ? setPicker(i) : setMsg("No tienes más personajes. Consíguelos en los sobres de la tienda."))}
                  className={`group ${FILA_ITEM} max-sm:aspect-[3/4] max-sm:w-[42%] max-sm:gap-2 max-sm:rounded-[14px] max-sm:border max-sm:flex-col max-sm:justify-center max-sm:text-center flex min-h-[120px] items-center gap-4 rounded-[22px] border-2 border-dashed p-4 text-left transition hover:border-[#5eb0ff] hover:bg-[#0a72ef]/10 sm:min-h-[260px] sm:flex-col sm:justify-center sm:text-center ${drag?.over === i ? "scale-[1.02] border-[#5eb0ff] bg-[#0a72ef]/20" : drag ? "border-[#5eb0ff]/60" : "border-white/20"}`}
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/[.08] text-[26px] leading-none text-white/80 ring-1 ring-white/15 transition group-hover:bg-[#0a72ef] group-hover:text-white max-sm:h-10 max-sm:w-10 max-sm:text-[22px] max-sm:ring-0">
                    +
                  </span>
                  <span>
                    <span className="block text-[16px] font-semibold max-sm:font-normal">Hueco {i + 1} libre</span>
                    <span className="block text-[13px] text-white/50 max-sm:hidden">{drag ? "Suéltalo aquí" : mine.length > team.length ? "Toca para elegir, o arrastra uno aquí" : "Consigue más en la tienda"}</span>
                    <span className="block text-[14px] text-white/55 sm:hidden">{mine.length > team.length ? "Toca para elegir" : "Abre sobres"}</span>
                  </span>
                </button>
              );
            const off = shadowed.get(c.id);
            return (
              <div
                key={c.id}
                data-slot={i}
                className={`${FILA_ITEM} max-sm:w-[42%] max-sm:rounded-none max-sm:!bg-transparent max-sm:p-0 max-sm:!shadow-none max-sm:!ring-0 flex flex-col rounded-[22px] bg-white/[.06] p-3 transition ${drag?.over === i && drag.id !== c.id ? "scale-[1.02] ring-2 ring-[#5eb0ff]" : ring(c.tier)} ${drag?.id === c.id ? "opacity-40" : ""}`}
              >
                <button
                  type="button"
                  {...dragProps(c.id)}
                  onClick={() => setSel(c.id)}
                  className={`relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[16px] bg-white/[.05] max-sm:aspect-[3/4] max-sm:rounded-[14px] ${ringMovil(c.tier)}`}
                  aria-label={`Ver a ${c.name}`}
                >
                  {c.image && <Image src={c.image} alt={c.name} fill sizes="(max-width: 640px) 240px, 300px" loading="lazy" unoptimized className="object-cover" style={{ objectPosition: POS }} />}
                  <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white/90 max-sm:hidden">{i + 1}</span>
                </button>
                <div className="flex min-w-0 flex-1 flex-col pt-3 max-sm:pt-2">
                  <p className="flex items-center gap-1.5 text-[17px] font-semibold leading-tight max-sm:!text-[16px] max-sm:font-normal">
                    <span className="truncate">{c.name}</span>
                    <span className="shrink-0 text-[12px] max-sm:hidden" style={{ color: TIERS[c.tier].color }}>
                      ●
                    </span>
                  </p>
                  <p className="mt-1 text-[13px] font-semibold max-sm:mt-0.5 max-sm:truncate max-sm:!text-[14px] max-sm:font-normal" style={{ color: KIND_COLOR[c.kind] }}>
                    <span className="max-sm:hidden"><EmojiIcon emoji={KIND_EMOJI[c.kind]} size={18} className="-my-1 mr-1 inline-block align-middle" /></span>{c.ability}
                  </p>
                  <p className="mt-1 line-clamp-3 text-[13px] leading-snug text-white/65 max-sm:hidden">{sentence(c.text)}</p>
                  {off && <p className="mt-1 text-[12px] text-[#ffb340] max-sm:hidden">No suma: {off} tiene la misma habilidad y es más fuerte.</p>}
                  <div className="mt-auto flex gap-2 pt-3 max-sm:hidden">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setPicker(i)}
                      className="max-sm:min-h-12 flex-1 rounded-full bg-white/10 px-3 py-2 text-[13px] font-semibold transition hover:bg-white/20 disabled:opacity-50"
                    >
                      Cambiar
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => remove(c.id)}
                      className="max-sm:hidden rounded-full px-3 py-2 text-[13px] font-medium text-white/60 transition hover:bg-[#ff453a]/20 hover:text-white disabled:opacity-50"
                    >
                      Quitar
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {/* Los huecos que aún no tienes: con candado y lo que hay que hacer para abrirlos */}
          {locked.map((l, i) => (
            <Link
              key={l.id}
              href={l.href}
              className={`group ${FILA_ITEM} max-sm:aspect-[3/4] max-sm:w-[42%] max-sm:gap-2 max-sm:rounded-[14px] max-sm:p-3 max-sm:ring-0 max-sm:bg-white/[.04] max-sm:flex-col max-sm:justify-center max-sm:text-center flex min-h-[120px] items-center gap-4 rounded-[22px] bg-black/25 p-4 text-left ring-1 ring-white/10 transition hover:bg-black/35 hover:ring-white/25 sm:min-h-[260px] sm:flex-col sm:justify-center sm:text-center`}
            >
              <span className="max-sm:h-10 max-sm:w-10 max-sm:ring-0 grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white/[.06] ring-1 ring-white/15">
                <svg viewBox="0 0 24 24" className="h-7 w-7 text-white/55 transition group-hover:text-white/80" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
                  <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
                </svg>
              </span>
              <span>
                <span className="block text-[12px] font-semibold uppercase tracking-[.14em] text-white/40 max-sm:hidden"><span className="sm:hidden">Cerrado</span><span className="max-sm:hidden">Hueco {size + i + 1} · cerrado</span></span>
                <span className="mt-1 block text-[15px] font-semibold leading-snug text-white/85 max-sm:mt-0 max-sm:!text-[14px] max-sm:font-normal max-sm:text-white/60">
                  <span className="max-sm:hidden"><EmojiIcon emoji={l.emoji} size={20} className="-my-1 mr-1.5 align-middle" /></span>{l.text}
                </span>
                <span className="mt-1 block text-[12px] text-white/40 max-sm:hidden">y se abre para siempre</span>
              </span>
            </Link>
          ))}
        </div>

        {/* Lo que te da el equipo, en limpio */}
        {team.length > 0 && (
          <div className="mt-6 rounded-[20px] bg-black/20 p-4 max-sm:hidden sm:p-5">
            <p className="text-[12px] font-semibold uppercase tracking-[.16em] text-white/50">Lo que suma tu equipo ahora</p>
            <ul className="mt-3 space-y-2">
              {team.map((c) => (
                <li key={c.id} className={`flex items-start gap-3 text-[15px] ${shadowed.has(c.id) ? "opacity-45 line-through decoration-white/30" : ""}`}>
                  <span className="mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: KIND_COLOR[c.kind] }} />
                  <span>
                    <b style={{ color: KIND_COLOR[c.kind] }}>{c.ability}</b> <span className="text-white/80">({c.name}): {c.text}</span>
                  </span>
                </li>
              ))}
            </ul>
            {team.length < size && mine.length > team.length && (
              <p className="mt-3 text-[13px] text-[#5eb0ff]">{size - team.length === 1 ? "Te queda 1 hueco libre" : `Te quedan ${size - team.length} huecos libres`}: estás dejando habilidades sin usar.</p>
            )}
          </div>
        )}
        {msg && <p className="mt-4 text-center text-[14px] text-white/80">{msg}</p>}
      </section>

      {/* Móvil: la colección es otra pantalla */}
      {!inCol && (
        <button type="button" onClick={() => openVer("coleccion")} className="flex min-h-[72px] w-full items-center gap-3 rounded-[28px] bg-white/[.08] py-2 pl-5 pr-3.5 text-left active:bg-white/[.12] sm:hidden">
          <span className="min-w-0 flex-1">
            <span className="block text-[18px] font-bold leading-snug">Tu colección</span>
            <span className="block text-[15px] text-white/60">
              Tienes {mine.length} de {cards.length}
            </span>
          </span>
          <Go />
        </button>
      )}

      {/* ---------- Tu colección ---------- */}
      <section data-tour-spot="pj-coleccion" className={inCol ? "" : "max-sm:hidden"}>
        <div className="flex flex-wrap items-end justify-between gap-3 max-sm:hidden">
          <div>
            <h2 className="text-[24px] font-semibold tracking-[-0.02em] max-sm:!text-[17px] max-sm:font-normal max-sm:tracking-normal">Tu colección</h2>
            <p className="mt-1 text-[14px] text-white/55">
              Tienes {mine.length} de {cards.length}.<span className="max-sm:hidden"> Toca uno para ver su habilidad, o arrástralo hasta un hueco de tu equipo.</span>
            </p>
          </div>
          <Link href="/juego/tienda" className="text-[14px] font-medium text-[#5eb0ff] hover:underline max-sm:-my-2 max-sm:flex max-sm:min-h-11 max-sm:items-center max-sm:!text-[16px] max-sm:font-normal">
            Conseguir más<span className="max-sm:hidden"> en la tienda →</span>
          </Link>
        </div>

        {/* Filtros */}
        <div className="mt-4 flex flex-wrap items-center gap-2 max-sm:mt-3 max-sm:flex-nowrap max-sm:gap-0.5 max-sm:rounded-full max-sm:bg-white/[.07] max-sm:p-1">
          {(
            [
              ["todos", `Todos ${cards.length}`],
              ["tengo", `Los tengo ${mine.length}`],
              ["faltan", `Me faltan ${cards.length - mine.length}`],
            ] as [Owned, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setOwned(k)}
              className={`max-sm:min-h-10 max-sm:flex-1 max-sm:px-2 max-sm:!text-[15px] max-sm:font-normal rounded-full px-4 py-1.5 text-[14px] font-medium transition max-sm:transition-none ${owned === k ? "bg-white text-[#070a17] !bg-[#fff] max-sm:!bg-white/[.18] max-sm:!text-white" : "bg-white/[.06] text-white/70 hover:bg-white/10 max-sm:!bg-transparent max-sm:text-white/60"}`}
            >
              <span className="max-sm:hidden">{label}</span>
              <span className="sm:hidden">{k === "todos" ? "Todos" : k === "tengo" ? "Los tengo" : "Me faltan"}</span>
            </button>
          ))}
          <span className="mx-1 h-5 w-px bg-white/15 max-sm:hidden" />
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(kind === k ? null : k)}
              className="rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition max-sm:hidden"
              style={kind === k ? { background: KIND_COLOR[k], color: "#070a17" } : { background: "rgba(255,255,255,.06)", color: KIND_COLOR[k] }}
            >
              {KIND_NAME[k]}
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <p className="mt-8 text-center text-white/50">Ninguno con este filtro.</p>
        ) : (
          [...TIER_ORDER].reverse().map((t) => {
            const list = shown.filter((c) => c.tier === t);
            if (!list.length) return null;
            return (
              <div key={t} className="mt-7 max-sm:mt-5">
                <p className="text-[13px] font-semibold uppercase tracking-[.18em] max-sm:!text-[17px] max-sm:font-normal max-sm:normal-case max-sm:tracking-normal max-sm:!text-white" style={{ color: TIERS[t].color }}>
                  <span className="max-sm:hidden">● </span>
                  {TIERS[t].name} <span className="max-sm:text-[15px] max-sm:text-white/45"><span className="max-sm:hidden">· </span>{list.filter((c) => c.have).length} de {list.length}</span>
                </p>
                <div className={`mt-3 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-5 lg:grid-cols-6 ${FILA}`}>
                  {/* En el móvil, una fila que se desliza de lado */}
                  {list.map((c) => {
                    const on = inTeam.has(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        {...(c.have ? dragProps(c.id) : {})}
                        onClick={() => setSel(c.id)}
                        className={`ps-group group ${FILA_ITEM} max-sm:w-[42%] min-w-0 text-left outline-none ${drag?.id === c.id ? "opacity-40" : ""}`}
                      >
                        <span className={`ps-sel relative block aspect-[3/4] overflow-hidden rounded-[18px] max-sm:rounded-[14px] bg-white/[.05] ${c.have ? ring(c.tier) : "ring-1 ring-white/10"}`}>
                          {c.image && (
                            <Image src={c.image} alt={c.name} fill sizes="200px" unoptimized loading="lazy" className={`object-cover ${c.have ? "" : "opacity-30 grayscale"}`} style={{ objectPosition: POS }} />
                          )}
                          {on && <span className="absolute left-2 top-2 rounded-full bg-[#30d158] px-2 py-0.5 text-[11px] font-bold text-[#052e16]"><span className="max-sm:hidden">En tu equipo</span><span className="sm:hidden">✓</span></span>}
                          {!c.have && <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white/70 max-sm:hidden">{c.exclusive ? "Temporada" : "Te falta"}</span>}
                        </span>
                        <b className={`mt-2 block truncate text-[14px] leading-tight max-sm:!text-[16px] max-sm:font-normal ${c.have ? "" : "text-white/55"}`}>{c.name}</b>
                        <span style={{ color: c.have ? KIND_COLOR[c.kind] : undefined }} className={`block truncate text-[12.5px] max-sm:mt-0.5 max-sm:!text-[14px] ${c.have ? "" : "text-white/40"}`}>
                          {c.ability}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* ---------- El personaje que se está arrastrando ---------- */}
      {drag &&
        dragged &&
        createPortal(
          <div
            aria-hidden
            className={`pointer-events-none fixed z-[80] aspect-[3/4] w-[92px] -translate-x-1/2 -translate-y-1/2 rotate-[-4deg] overflow-hidden rounded-[16px] bg-[#0c1222] shadow-[0_20px_50px_rgba(0,0,0,.6)] ${ring(dragged.tier)}`}
            style={{ left: drag.x, top: drag.y }}
          >
            {dragged.image && <Image src={dragged.image} alt="" fill sizes="92px" unoptimized className="object-cover" style={{ objectPosition: POS }} />}
            <span className="absolute inset-x-0 bottom-0 bg-black/65 px-1.5 py-1 text-center text-[11px] font-semibold text-white">{dragged.name}</span>
          </div>,
          document.body,
        )}

      {/* ---------- Elegir para un hueco ---------- */}
      {picker !== null &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setPicker(null)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Elegir personaje"
              onClick={(e) => e.stopPropagation()}
              className="max-sm:max-h-[calc(100dvh-24px)] flex max-h-[88dvh] w-full max-w-[640px] flex-col overflow-hidden rounded-t-[28px] bg-[#0c1222] text-white ring-1 ring-white/15 sm:rounded-[28px]"
            >
              <div className="flex items-start justify-between gap-3 p-5 pb-3 sm:p-6 sm:pb-3">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[.16em] text-[#5eb0ff] max-sm:hidden">Hueco {picker + 1}</p>
                  <h3 className="mt-1 text-[22px] font-semibold">{team[picker] ? `Cambiar a ${team[picker].name} por…` : "Elige un personaje"}</h3>
                </div>
                <button type="button" onClick={() => setPicker(null)} className="max-sm:h-12 max-sm:w-12 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-[22px] leading-none" aria-label="Cerrar">
                  ×
                </button>
              </div>
              <ul className="flex-1 space-y-2 overflow-y-auto overscroll-contain px-3 pb-5 max-sm:pb-[calc(20px+env(safe-area-inset-bottom))] sm:px-4">
                {mine
                  // En un hueco libre, solo los que no están ya; al cambiar a uno, también los del equipo (se cambian de sitio)
                  .filter((c) => c.id !== team[picker]?.id && (team[picker] || !inTeam.has(c.id)))
                  .map((c) => {
                    const on = inTeam.has(c.id);
                    const dup = team.some((t) => t.id !== team[picker]?.id && t.ability === c.ability);
                    return (
                      <li key={c.id}>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => put(c.id, picker)}
                          className="flex w-full items-center gap-4 rounded-[18px] p-2.5 text-left transition hover:bg-white/[.07] disabled:opacity-50"
                        >
                          <span className={`relative aspect-[3/4] w-[58px] shrink-0 overflow-hidden rounded-[12px] bg-white/[.05] ${ring(c.tier)}`}>
                            {c.image && <Image src={c.image} alt="" fill sizes="58px" unoptimized className="object-cover" style={{ objectPosition: POS }} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 text-[16px] font-semibold">
                              <span className="truncate">{c.name}</span>
                              <span className="shrink-0 text-[12px]" style={{ color: TIERS[c.tier].color }}>
                                ● {TIERS[c.tier].name}
                              </span>
                            </span>
                            <span className="block text-[13px] font-semibold" style={{ color: KIND_COLOR[c.kind] }}>
                              <EmojiIcon emoji={KIND_EMOJI[c.kind]} size={18} className="-my-1 mr-1 inline-block align-middle" />{c.ability}
                            </span>
                            <span className="block text-[13px] leading-snug text-white/60">{sentence(c.text)}</span>
                            {on && <span className="mt-0.5 block text-[12px] text-[#30d158]">Ya está en tu equipo: se cambian de sitio</span>}
                            {!on && dup && <span className="mt-0.5 block text-[12px] text-[#ffb340]">Ya llevas esta habilidad: solo sumaría la más fuerte</span>}
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </div>
          </div>,
          document.body,
        )}

      {/* ---------- Ficha de un personaje ---------- */}
      {card &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm max-sm:items-end max-sm:p-0" onClick={() => setSel(null)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label={card.name}
              onClick={(e) => e.stopPropagation()}
              className="max-sm:max-h-[calc(100dvh-24px)] max-sm:overscroll-contain max-sm:rounded-b-none relative max-h-[92dvh] w-full max-w-[760px] overflow-y-auto rounded-[30px] bg-[#0c1222] text-white ring-1 ring-white/15 sm:grid sm:grid-cols-[260px_1fr]"
            >
              <button type="button" onClick={() => setSel(null)} className="max-sm:h-12 max-sm:w-12 absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full bg-black/50 text-[22px] leading-none" aria-label="Cerrar">
                ×
              </button>
              <div className="relative mx-auto mt-5 aspect-[3/4] w-[200px] max-sm:w-[min(150px,24dvh)] overflow-hidden rounded-[22px] sm:m-5 sm:w-auto sm:self-start">
                {card.image && <Image src={card.image} alt={card.name} fill sizes="260px" unoptimized className={`object-cover ${card.have ? "" : "opacity-40 grayscale"}`} />}
              </div>
              <div className="p-6 pt-4 max-sm:p-4 max-sm:pb-[calc(16px+env(safe-area-inset-bottom))] sm:pl-2 sm:pt-7">
                <p className="text-[14px] font-semibold max-sm:text-center" style={{ color: TIERS[card.tier].color }}>
                  ● {TIERS[card.tier].name}
                </p>
                <h3 className="mt-1 text-[30px] max-sm:text-center max-sm:!text-[23px] font-semibold leading-tight tracking-[-0.02em]">{card.name}</h3>

                <div className="mt-5 rounded-[22px] p-5 max-sm:mt-3 max-sm:p-4" style={{ background: `${KIND_COLOR[card.kind]}1f`, boxShadow: `inset 0 0 0 1.5px ${KIND_COLOR[card.kind]}66` }}>
                  <p className="text-[13px] font-semibold uppercase tracking-[.16em] text-white/60 max-sm:hidden">Su habilidad</p>
                  <p className="mt-1 text-[26px] max-sm:mt-0 max-sm:!text-[20px] font-bold leading-tight" style={{ color: KIND_COLOR[card.kind] }}>
                    <EmojiIcon emoji={KIND_EMOJI[card.kind]} size={18} className="-my-1 mr-1 inline-block align-middle" />{card.ability}
                  </p>
                  <p className="mt-2 text-[20px] max-sm:mt-1 max-sm:!text-[17px] font-medium leading-snug text-white">{sentence(card.text)}</p>
                  <p className="mt-3 text-[15px] text-white/65 max-sm:hidden">
                    <b className="text-white/85">{KIND_NAME[card.kind]}:</b> {KIND_HINT[card.kind]}
                  </p>
                </div>

                {!card.have && card.exclusive ? (
                  <>
                    <p className="mt-4 text-[16px] text-white/65 max-sm:mt-3 max-sm:text-white/85">Te falta. Es un premio de temporada<span className="max-sm:hidden">: no sale en sobres ni en la tienda</span>.</p>
                    <Link href="/juego/temporada" className="max-sm:mt-3 max-sm:flex max-sm:min-h-12 max-sm:items-center max-sm:justify-center max-sm:!text-[17px] mt-4 inline-block rounded-full vm-white px-6 py-3 text-[15px] font-semibold">
                      Ver la temporada
                    </Link>
                  </>
                ) : !card.have ? (
                  <>
                    <p className="mt-4 text-[16px] text-white/65 max-sm:mt-3 max-sm:text-white/85"><span className="sm:hidden">Sale en los sobres y en la tienda.</span><span className="max-sm:hidden">Te falta. Sale en los sobres y lo puedes comprar en la tienda.</span></p>
                    <Link href="/juego/tienda" className="max-sm:mt-3 max-sm:flex max-sm:min-h-12 max-sm:items-center max-sm:justify-center max-sm:!text-[17px] mt-4 inline-block rounded-full vm-white px-6 py-3 text-[15px] font-semibold">
                      Ir a la tienda
                    </Link>
                  </>
                ) : inTeam.has(card.id) ? (
                  <div className="mt-5 space-y-3">
                    <p className="text-[15px] text-[#30d158]">
                      {shadowed.get(card.id)
                        ? `Está en tu equipo, pero no suma: ${shadowed.get(card.id)} tiene la misma habilidad y es más fuerte.`
                        : "✓ Está en tu equipo: su habilidad cuenta ahora."}
                    </p>
                    {/* Móvil: en la fila del equipo no hay botones; aquí se cambia por otro */}
                    {mine.length > team.length && (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => {
                          const i = team.findIndex((t) => t.id === card.id);
                          setSel(null);
                          setPicker(i);
                        }}
                        className="min-h-12 w-full rounded-full bg-[#0a72ef] text-[17px] font-semibold text-white disabled:opacity-50 sm:hidden"
                      >
                        Cambiar por otro
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => remove(card.id)}
                      className="max-sm:min-h-11 max-sm:w-full max-sm:!bg-transparent max-sm:!text-[16px] max-sm:font-normal max-sm:text-white/70 rounded-full bg-white/10 px-6 py-3 text-[15px] font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
                    >
                      Quitar del equipo
                    </button>
                  </div>
                ) : team.length < size ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => put(card.id, team.length)}
                    className="max-sm:sticky max-sm:bottom-[calc(12px+env(safe-area-inset-bottom))] max-sm:mt-3 max-sm:min-h-12 max-sm:w-full max-sm:!text-[17px] max-sm:shadow-[0_0_0_12px_#0c1222] vm-white mt-5 rounded-full px-6 py-3 text-[15px] font-semibold disabled:opacity-50"
                  >
                    Poner en mi equipo<span className="max-sm:hidden"> ({team.length + 1}/{size})</span>
                  </button>
                ) : (
                  <div className="mt-5 space-y-2.5">
                    <p className="text-[14px] text-white/70">Tu equipo está lleno. ¿A quién sustituye?</p>
                    <div className="flex flex-wrap gap-2">
                      {team.map((a, i) => (
                        <button
                          key={a.id}
                          type="button"
                          disabled={pending}
                          onClick={() => put(card.id, i)}
                          className="max-sm:min-h-12 max-sm:w-full max-sm:!text-[17px] rounded-full bg-white/12 px-4 py-2 text-[14px] font-semibold text-white ring-1 ring-white/15 transition hover:bg-white hover:text-[#070a17] disabled:opacity-50"
                        >
                          En lugar de {a.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
