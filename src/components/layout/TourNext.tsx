"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { saveTourStep } from "@/lib/community/tour-actions";
import { haptic, sounds } from "@/lib/core/fx";
import Bola, { type BolaName } from "@/components/ui/Bola";
import type { TourMap } from "@/lib/courses/tour-map";

/**
 * Recorrido nuevo (propuestas A, B y C para Pau, 17-12-2026: «demasiado texto y no se entiende»).
 * Todo pasa en Inicio, sin cambiar de pantalla: 4 bloques de color + «Empieza aquí». Una frase por paso y un botón grande.
 * Usa el mismo `tour_step` que el recorrido de antes (0 sin empezar, 1…5 el paso, 99 hecho).
 */
export type Variant = "a" | "b" | "c";

type Step = { sel: string; bola: BolaName; title: string; line: string; story: string; bg: string; ink: string };

const block = (href: string) => `[data-tour-block="${href}"] || [data-tour="${href}"]`;
const START = '[data-tour-spot="inicio-ahora"]';

function stepsFor(study: boolean): Step[] {
  const learn: Step = { sel: block("/classroom"), bola: "b-aprender", title: "Aprender", line: "Vídeos cortos para aprender IA, a tu ritmo.", story: "Aquí aprendes IA", bg: "#cf5a2a", ink: "#fff" };
  const talk: Step = { sel: block("/community"), bola: "b-comunidad", title: "Comunidad", line: "Pregunta lo que quieras. Aquí te ayudamos.", story: "Nunca estás solo", bg: "#5db8ea", ink: "#0b2540" };
  const first: Step = { sel: START, bola: "inicio", title: "Empieza aquí", line: "Tu primera lección te espera.", story: "Empieza aquí", bg: "#ff6a1a", ink: "#fff" };
  if (study)
    return [
      learn,
      talk,
      { sel: block("/calendar"), bola: "b-calendario", title: "Calendario", line: "Las clases en directo con Pau.", story: "Clases en directo", bg: "#2853b0", ink: "#fff" },
      { sel: block("/members"), bola: "b-equipo", title: "Miembros", line: "Tus compañeros de clase. Salúdalos.", story: "Tus compañeros", bg: "#f7d150", ink: "#3b2a00" },
      first,
    ];
  return [
    learn,
    { sel: block("/juego"), bola: "b-jugar", title: "Jugar", line: "Lo que aprendes te sirve para ganar países.", story: "Y juegas mientras aprendes", bg: "#2853b0", ink: "#fff" },
    talk,
    { sel: block("/album"), bola: "b-premios", title: "Mis premios", line: "Cada curso que acabas te regala un cromo.", story: "Ganas premios de verdad", bg: "#f7d150", ink: "#3b2a00" },
    first,
  ];
}

/** Lo que de verdad se ve («a || b»: si no se ve a, b). */
const seen = (selector: string): HTMLElement | undefined => {
  const [one, ...rest] = selector.split(" || ");
  const el = Array.from(document.querySelectorAll<HTMLElement>(one)).find((e) => {
    const b = e.getBoundingClientRect();
    return b.width > 0 && b.height > 0;
  });
  return el ?? (rest.length ? seen(rest.join(" || ")) : undefined);
};

type Box = { x: number; y: number; w: number; h: number };
function useBox(selector: string | null) {
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    if (!selector) return;
    let id = 0;
    const tick = () => {
      const r = seen(selector)?.getBoundingClientRect();
      const nb = r ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null;
      setBox((p) => (p && nb && p.x === nb.x && p.y === nb.y && p.w === nb.w && p.h === nb.h ? p : nb));
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, [selector]);
  return selector ? box : null;
}

function useViewport() {
  const [vp, setVp] = useState({ w: 390, h: 844 });
  useLayoutEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return vp;
}

/** Alto real de la tarjeta (para colocarla sin que se salga de la pantalla). */
function useHeight(initial: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(initial);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    setH(el.offsetHeight);
    return () => ro.disconnect();
  }, []);
  return [ref, h] as const;
}

/** Baja la página para que lo iluminado quede arriba, debajo de la cabecera. */
function useScrollTo(selector: string | null) {
  useEffect(() => {
    if (!selector) return;
    let n = 0;
    const t = setInterval(() => {
      const el = seen(selector);
      if (!el && ++n < 20) return;
      clearInterval(t);
      if (!el) return;
      const head = window.innerWidth < 768 ? 84 : 96;
      const r = el.getBoundingClientRect();
      // Si ya se ve entero y le queda sitio debajo a la tarjeta, no se mueve nada
      if (r.top >= 8 && r.bottom <= window.innerHeight - 300) return;
      const top = r.top + window.scrollY - head;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }, 120);
    return () => clearInterval(t);
  }, [selector]);
}

/** El agujero de luz sobre lo real: oscurece todo lo demás. Tocarlo = seguir. */
function Hole({ box, dim, onTap, label }: { box: Box | null; dim: number; onTap: () => void; label: string }) {
  if (!box) return <div className="absolute inset-0" style={{ background: `rgba(8,10,18,${dim})` }} />;
  const pad = 8;
  return (
    <button
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
      className="rec-hole absolute rounded-[30px]"
      style={{ left: box.x - pad, top: box.y - pad, width: box.w + pad * 2, height: box.h + pad * 2, boxShadow: `0 0 0 9999px rgba(8,10,18,${dim}), 0 0 0 4px #fff` }}
    />
  );
}

/** Puntos de avance: hecho = oscuro, ahora = oscuro y largo, falta = gris claro (se distingue por lo claro, no por el color). */
function Dots({ at, total }: { at: number; total: number }) {
  return (
    <div className="flex items-center gap-2.5" aria-label={`Paso ${at} de ${total}`}>
      <span className="flex gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-2.5 rounded-full transition-all duration-300 ${i + 1 === at ? "w-7 bg-[#14161f]" : i + 1 < at ? "w-2.5 bg-[#14161f]" : "w-2.5 bg-[#d5d7de]"}`} />
        ))}
      </span>
      <span className="text-[16px] font-semibold text-[#5b5f6b]">
        {at} de {total}
      </span>
    </div>
  );
}

const BIG = "rec-btn outline-none focus-visible:ring-4 focus-visible:ring-[#14161f]/40 h-14 w-full rounded-full bg-[#ff6a1a] text-[19px] font-bold text-white active:brightness-95 hover:brightness-105";
const SKIP = "min-h-11 shrink-0 px-2 text-[17px] font-semibold text-[#5b5f6b] underline-offset-4 hover:underline";

export default function TourNext({ variant, start, name, studyMode, map }: { variant: Variant; start: number; name: string; studyMode: boolean; map: TourMap }) {
  const router = useRouter();
  const pathname = usePathname();
  const steps = stepsFor(studyMode);
  const total = steps.length;
  const [at, setAtState] = useState(Math.min(Math.max(1, start), total));
  const [closed, setClosed] = useState(false);
  const [, startSave] = useTransition();
  const vp = useViewport();
  const first = name.trim().split(/\s+/)[0] || "";
  const s = steps[at - 1];
  const storyDone = variant !== "b" || at === total;
  const spotSel = !closed && pathname === "/inicio" && storyDone ? s.sel : null;
  const box = useBox(spotSel);
  useScrollTo(spotSel);

  // Todo pasa en Inicio
  useEffect(() => {
    if (!closed && pathname !== "/inicio") router.push("/inicio");
  }, [closed, pathname, router]);

  // Hueco al final para que la página pueda subir lo iluminado (y nada se mueva debajo)
  useEffect(() => {
    if (closed) return;
    document.body.style.paddingBottom = "60vh";
    return () => {
      document.body.style.paddingBottom = "";
    };
  }, [closed]);

  function go(n: number) {
    sounds.tick();
    haptic(8);
    setAtState(n);
    startSave(() => saveTourStep(n).catch(() => {})); // sin conexión no pasa nada: se sigue y ya se guardará
  }
  function finish(to: string) {
    sounds.done();
    setClosed(true);
    startSave(async () => {
      await saveTourStep(99).catch(() => {});
      router.push(to);
      router.refresh();
    });
  }
  const next = () => (at < total ? go(at + 1) : finish(map.first));
  const back = () => at > 1 && go(at - 1);
  const skip = () => finish(pathname);

  if (closed) return null;
  const last = at === total;
  const cta = last ? "Empezar" : "Siguiente";

  // ---------- B: historia a pantalla completa, y al final una sola luz en «Empieza aquí» ----------
  if (variant === "b" && !last) return <Story steps={steps} at={at} total={total} first={first} onGo={go} onSkip={skip} wide={vp.w >= 768} />;

  // ---------- C: un personaje que habla al lado de lo iluminado ----------
  if (variant === "c")
    return (
      <div className="fixed inset-0 z-[80]" onClick={() => sounds.tick()}>
        <Hole box={box} dim={0.6} onTap={next} label={cta} />
        <Coach box={box} vp={vp} step={s} at={at} total={total} first={first} cta={cta} onNext={next} onBack={back} onSkip={skip} />
      </div>
    );

  // ---------- A (y el final de B): luz sobre lo real + tarjeta corta abajo (o arriba si tapa) ----------
  return (
    <div className="fixed inset-0 z-[80]" onClick={() => sounds.tick()}>
      <Hole box={box} dim={0.72} onTap={next} label={cta} />
      <Sheet box={box} vp={vp}>
        <div className="flex items-center justify-between gap-3">
          <Dots at={at} total={total} />
          {!last && (
            <button onClick={skip} className={SKIP}>
              Saltar
            </button>
          )}
        </div>
        <div className="mt-4 flex items-center gap-4">
          <Bola name={s.bola} size={72} className="shrink-0 max-[359px]:!h-14 max-[359px]:!w-14" />
          <div className="min-w-0">
            {at === 1 && <p className="text-[18px] font-semibold text-[#5b5f6b]">Hola, {first}</p>}
            <h2 className="text-[26px] font-extrabold leading-[1.1] tracking-[-0.01em] text-[#14161f]">{s.title}</h2>
            <p className="mt-1 text-[19px] leading-snug text-[#2a2d38]">{s.line}</p>
          </div>
        </div>
        <div className="mt-5 flex items-center gap-3">
          {at > 1 && !(variant === "b" && last) && (
            <button onClick={back} aria-label="Atrás" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#eef0f4] text-[24px] font-bold text-[#14161f]">
              ‹
            </button>
          )}
          <button onClick={next} className={BIG}>
            {cta}
          </button>
        </div>
      </Sheet>
    </div>
  );
}

/** La tarjeta de A: abajo; si tapa lo iluminado, arriba. Siempre dentro de la pantalla. */
function Sheet({ box, vp, children }: { box: Box | null; vp: { w: number; h: number }; children: ReactNode }) {
  const [ref, h] = useHeight(260);
  const wide = vp.w >= 768;
  const m = wide ? 24 : 12;
  const covers = box && box.y + box.h + 8 > vp.h - h - m && box.y - 8 > h + m;
  const style: CSSProperties = covers ? { top: m } : { bottom: `calc(env(safe-area-inset-bottom) + ${m}px)` };
  return (
    <div
      ref={ref}
      onClick={(e) => e.stopPropagation()}
      className="rec-card absolute left-1/2 max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-[520px] -translate-x-1/2 overflow-y-auto rounded-[28px] bg-white p-6 shadow-[0_24px_60px_-12px_rgba(0,0,0,.45)] max-[359px]:p-5"
      style={style}
    >
      {children}
    </div>
  );
}

/** C: el personaje y su bocadillo, pegados a lo iluminado (debajo si cabe; si no, encima). Se mueven con suavidad. */
function Coach({
  box,
  vp,
  step,
  at,
  total,
  first,
  cta,
  onNext,
  onBack,
  onSkip,
}: {
  box: Box | null;
  vp: { w: number; h: number };
  step: Step;
  at: number;
  total: number;
  first: string;
  cta: string;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  const [ref, h] = useHeight(220);
  const w = Math.min(420, vp.w - 24);
  const gap = 18;
  let top = (vp.h - h) / 2;
  let below = true;
  let left = (vp.w - w) / 2;
  if (box) {
    if (box.y + box.h + gap + h <= vp.h - 12) top = box.y + box.h + gap;
    else if (box.y - gap - h >= 12) {
      top = box.y - gap - h;
      below = false;
    } else top = vp.h - h - 12;
    left = Math.min(Math.max(12, box.x + box.w / 2 - w / 2), vp.w - w - 12);
  }
  top = Math.max(12, Math.min(top, vp.h - h - 12));
  const tail = box ? Math.min(Math.max(28, box.x + box.w / 2 - left), w - 28) : -100;
  return (
    <div
      ref={ref}
      onClick={(e) => e.stopPropagation()}
      className="rec-coach absolute max-h-[calc(100dvh-24px)] overflow-y-auto"
      style={{ width: w, transform: `translate(${left}px, ${top}px)`, left: 0, top: 0 }}
    >
      <div className="relative rounded-[26px] bg-white p-5 shadow-[0_24px_60px_-12px_rgba(0,0,0,.45)] max-[359px]:p-4">
        {box && <span aria-hidden className={`absolute h-5 w-5 rotate-45 bg-white ${below ? "-top-2" : "-bottom-2"}`} style={{ left: tail - 10 }} />}
        <div className="flex items-start gap-3.5">
          <Bola key={at} name={step.bola} size={84} className="rec-bob shrink-0 max-[359px]:!h-16 max-[359px]:!w-16" />
          <div className="min-w-0 flex-1 pt-1">
            <p className="text-[20px] leading-snug text-[#14161f] max-[359px]:text-[18px]">
              {at === 1 && <>¡Hola, {first}! </>}
              <b className="font-extrabold">{step.title}.</b> {step.line}
            </p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          {at > 1 && (
            <button onClick={onBack} aria-label="Atrás" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#eef0f4] text-[24px] font-bold text-[#14161f]">
              ‹
            </button>
          )}
          <button onClick={onNext} className={BIG}>
            {cta}
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <Dots at={at} total={total} />
          {at < total && (
            <button onClick={onSkip} className={SKIP}>
              Saltar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** B: tarjetas a pantalla completa que se pasan con el dedo, como al abrir una app nueva. */
function Story({ steps, at, total, first, onGo, onSkip, wide }: { steps: Step[]; at: number; total: number; first: string; onGo: (n: number) => void; onSkip: () => void; wide: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const cards = steps.slice(0, total - 1);
  // Al cambiar de paso con el botón, la tira se desliza a su tarjeta
  useEffect(() => {
    const t = track.current;
    if (!t) return;
    const x = (at - 1) * t.clientWidth;
    if (Math.abs(t.scrollLeft - x) > 4) t.scrollTo({ left: x, behavior: "smooth" });
  }, [at]);
  // Con el dedo: al soltar en otra tarjeta, ese es el paso
  const onScroll = () => {
    const t = track.current;
    if (!t) return;
    const i = Math.round(t.scrollLeft / t.clientWidth) + 1;
    if (i !== at && Math.abs(t.scrollLeft - (i - 1) * t.clientWidth) < 2) onGo(i);
  };
  const s = steps[at - 1];
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-[rgba(8,10,18,.72)] md:p-6">
      <div className="rec-card relative flex h-[100dvh] w-full flex-col overflow-hidden bg-white md:h-[min(760px,calc(100dvh-48px))] md:max-w-[460px] md:rounded-[28px]" style={{ background: s.bg, transition: "background .35s" }}>
        <div className="flex items-center justify-end px-4 pt-[max(12px,env(safe-area-inset-top))]">
          <button onClick={onSkip} className="min-h-12 rounded-full bg-white/90 px-5 text-[17px] font-bold text-[#14161f]">
            Saltar
          </button>
        </div>
        <div ref={track} onScroll={onScroll} className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
          {cards.map((c, i) => (
            <div key={c.title} className="flex w-full shrink-0 snap-center flex-col items-center justify-center px-8 pb-4 text-center" style={{ color: c.ink }}>
              <Bola name={c.bola} size={wide ? 240 : 220} className="!h-auto max-h-[38dvh] !w-[min(220px,60vw)] md:!w-[240px] [@media(max-height:660px)]:max-h-[30dvh]" />
              {i === 0 && <p className="mt-5 text-[20px] font-semibold opacity-90">Hola, {first}</p>}
              <h2 className={`${i === 0 ? "mt-1" : "mt-6"} text-[32px] font-extrabold leading-[1.08] tracking-[-0.015em] max-[359px]:text-[27px]`}>{c.story}</h2>
              <p className="mt-3 max-w-[340px] text-[20px] leading-snug opacity-95 max-[359px]:text-[18px]">{c.line}</p>
            </div>
          ))}
        </div>
        <div className="rounded-t-[28px] bg-white px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-5 md:rounded-b-[28px]">
          <div className="flex justify-center">
            <Dots at={at} total={total} />
          </div>
          <button onClick={() => onGo(at + 1)} className={`${BIG} mt-4`}>
            Siguiente
          </button>
        </div>
      </div>
    </div>
  );
}
