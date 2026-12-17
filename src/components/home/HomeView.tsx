import Link from "next/link";
import Cover from "@/components/ui/Cover";
import Bola, { type BolaName } from "@/components/ui/Bola";
import type { Home, HomeHero, HomeSignal, HomeTile } from "@/lib/home/home-rules";

/** Títulos de sección: en el móvil, finos y de tamaño normal (como PlayStation y Nintendo) */
const H2 = "text-[22px] font-semibold tracking-[-0.02em] max-sm:text-[19px] max-sm:font-medium max-sm:tracking-[-0.01em]";
/** Quita el emoji del principio de cada trozo («🔥 2 días seguidos» → «2 días seguidos») */
const plain = (line: string) =>
  line
    .split(" · ")
    .map((b) => b.replace(/^(\p{Extended_Pictographic}|\uFE0F|\u200D)+\s*/u, ""))
    .join(" · ");

/** Las señales de «Para ti, hoy» que tienen su bola de pelo (las demás siguen con su emoji o bandera). */
const SIGNAL_BOLA: Record<string, BolaName | undefined> = {
  "rescate-racha": "racha",
  "cofre-misiones": "cofre",
  cofre: "cofre",
  pasaporte: "pasaporte",
  album: "album",
  equipo: "juego",
  misiones: "objetivos",
  avisos: "comunidad",
  clase: "calendario",
};

/** El Inicio, como la portada de una consola: lo tuyo a lo grande, tres señales y tus cursos. */
export default function HomeView({ home }: { home: Home }) {
  return (
    <div className="game-light -mt-1">
      <header className="cr-rise">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] [overflow-wrap:anywhere] max-sm:text-[24px] max-sm:tracking-[-0.02em] sm:text-[40px]">{home.hello}</h1>
        <p className="mt-0.5 text-[15px] text-ink-2 max-sm:hidden sm:mt-1 sm:text-[16px]">{home.line}</p>
        {/* En el móvil, una línea gris discreta, sin chapas ni emojis */}
        <p className="mt-1 text-mute max-sm:text-[15px] sm:hidden">{plain(home.line)}</p>
      </header>

      <div data-tour-spot="inicio-ahora" className="mt-4 max-sm:mt-5 sm:mt-6">
        <div className="max-sm:hidden">
          <Hero h={home.hero} />
        </div>
        <HeroMobile h={home.hero} />
      </div>

      <section data-tour-spot="inicio-senales" className="mt-10 max-sm:mt-9">
        <h2 className={H2}>Para ti, hoy</h2>
        {/* Móvil: lista de filas enteras (Pau: nada de tarjetas cortadas por el borde) */}
        <div className={`mt-4 grid grid-cols-1 gap-4 max-sm:mt-3 max-sm:gap-2.5 md:gap-6 ${home.signals.length > 2 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          {home.signals.map((s) => (
            <Signal key={s.kind} s={s} />
          ))}
        </div>
      </section>

      {home.courses.length > 0 && (
        <section data-tour-spot="inicio-cursos" className="mt-11 max-sm:mt-9">
          <div className="flex items-baseline justify-between gap-4 max-sm:items-center">
            <h2 className={H2}>Tus cursos</h2>
            <Link prefetch={false} href="/classroom" className="shrink-0 text-[15px] font-semibold text-[#0071e3] hover:underline max-sm:min-h-11 max-sm:content-center max-sm:pl-4 max-sm:font-medium">
              Ver todos
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-7 max-sm:mt-2 max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-4 max-sm:[&>*:nth-child(n+5)]:hidden sm:grid-cols-2 md:grid-cols-3">
            {home.courses.map((c) => (
              <CourseTile key={c.id} c={c} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Hero({ h }: { h: HomeHero }) {
  const pct = h.progress?.total ? Math.round((h.progress.done / h.progress.total) * 100) : 0;
  return (
    <section data-home-hero={h.kind} className="relative isolate overflow-hidden rounded-[28px] bg-white ring-1 ring-black/[.05] shadow-[0_30px_70px_-40px_rgba(15,23,42,.45)] [transform:translateZ(0)] sm:rounded-[32px]">
      {h.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img loading="lazy" decoding="async" src={h.cover} alt="" className="absolute -inset-16 h-[calc(100%+8rem)] w-[calc(100%+8rem)] max-w-none object-cover" style={{ filter: "blur(40px) saturate(1.4)" }} />
      )}
      <div
        className={`absolute inset-0 ${h.cover ? "bg-[linear-gradient(180deg,rgba(255,255,255,.72)_0%,rgba(255,255,255,.93)_45%)] lg:bg-[linear-gradient(90deg,rgba(255,255,255,.96)_0%,rgba(255,255,255,.84)_45%,rgba(255,255,255,.4)_100%)]" : "bg-[linear-gradient(135deg,#e8f1ff,#fff_55%,#f3ecff)]"}`}
      />
      <div className="relative grid grid-cols-1 items-center gap-4 p-4 sm:gap-8 sm:p-10 lg:min-h-[400px] lg:grid-cols-[1fr_minmax(0,500px)]">
        <div className="order-2 min-w-0 px-1 pb-1 sm:p-0 lg:order-1">
          <p className="text-[15px] font-semibold text-[#0060c2]">{h.eyebrow}</p>
          <h2 className="mt-1.5 text-balance text-[26px] font-semibold leading-[1.08] tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-[44px]">{h.title}</h2>
          <p className="mt-2 max-sm:hidden max-w-[560px] text-[16px] leading-snug text-ink-2 sm:mt-3 sm:text-[17px] sm:leading-relaxed">{h.text}</p>
          {h.progress && h.progress.done > 0 && (
            <div className="mt-3.5 max-w-[440px] sm:mt-5">
              <div className="flex justify-between text-[14px] text-ink-2">
                <span>{pct} % hecho</span>
                <b className="text-ink">
                  {h.progress.done} de {h.progress.total} lecciones
                </b>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10">
                <div className="h-full rounded-full bg-[#0071e3]" style={{ width: `${Math.max(2, pct)}%` }} />
              </div>
            </div>
          )}
          <Link href={h.href} className="ps-sel ps-big mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-9 py-3.5 max-sm:min-h-[52px] max-sm:px-4 max-sm:font-bold text-center text-[18px] sm:mt-6 sm:py-4 font-semibold text-white sm:w-auto">
            <span aria-hidden>▶</span> {h.go}
          </Link>
          {h.note && <p className="mt-4 text-[15px] font-medium text-ink-2">{h.note}</p>}
        </div>
        <div className="order-1 overflow-hidden rounded-[20px] lg:order-2 lg:rounded-[24px]" aria-hidden>
          {h.cover ? <Cover src={h.cover} title={h.title} size="lg" loading="eager" className="aspect-[2/1] w-full sm:aspect-[16/9]" /> : <div className="grid w-full place-items-center py-3 text-[92px] leading-none sm:aspect-[16/9] sm:py-0 sm:text-[150px]">{h.emoji}</div>}
        </div>
      </div>
    </section>
  );
}

/**
 * Móvil: «Continuar» como tarjeta (como la PlayStation App): la portada pequeña a la izquierda, el nombre
 * y cómo vas a la derecha, y un solo botón azul debajo. Sin desenfoques (frenan el móvil) y sin notas de premio.
 */
function HeroMobile({ h }: { h: HomeHero }) {
  const pct = h.progress?.total ? Math.round((h.progress.done / h.progress.total) * 100) : 0;
  const started = !!h.progress && h.progress.done > 0;
  return (
    <section data-home-hero={h.kind} className="rounded-[22px] bg-white p-3 ring-1 ring-black/[.06] sm:hidden">
      <Link href={h.href} className="flex items-center gap-3.5" aria-hidden tabIndex={-1}>
        <span className="block w-[42%] max-w-[170px] shrink-0 overflow-hidden rounded-[14px] bg-black/[.04]">
          {h.cover ? (
            <Cover src={h.cover} title={h.title} size="lg" loading="eager" className="aspect-[16/9] w-full" />
          ) : (
            <span className="grid aspect-[16/9] w-full place-items-center bg-[#eef3fb] text-[52px] leading-none">{h.emoji}</span>
          )}
        </span>
        <span className="min-w-0 flex-1 py-1">
          <span className="line-clamp-3 text-[18px] font-semibold leading-snug tracking-[-0.01em] text-ink [overflow-wrap:anywhere]">{h.title}</span>
          <span className="mt-1 block text-mute max-sm:text-[15px]">{started ? `${h.progress!.done} de ${h.progress!.total} lecciones` : h.eyebrow}</span>
          {started && (
            <span className="mt-2 block h-1 overflow-hidden rounded-full bg-black/[.08]">
              <span className="block h-full rounded-full bg-[#0071e3]" style={{ width: `${Math.max(3, pct)}%` }} />
            </span>
          )}
        </span>
      </Link>
      <Link href={h.href} className="mt-3 flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#0071e3] px-4 text-center font-semibold text-white active:bg-[#0060c2] max-sm:text-[17px]">
        {h.go}
      </Link>
    </section>
  );
}

function Signal({ s }: { s: HomeSignal }) {
  return (
    <Link
      prefetch={false}
      href={s.href}
      data-home-signal={s.kind}
      className="game-tile tile-row relative flex min-w-0 gap-4 overflow-hidden rounded-[24px] bg-white p-5 max-sm:items-center max-sm:gap-3.5 max-sm:rounded-[18px] max-sm:p-3.5 max-sm:shadow-none shadow-[0_14px_34px_-18px_rgba(15,23,42,.22)] ring-1 ring-black/[.06] md:flex-col md:gap-0 md:p-6"
    >
      <span className="grid h-[68px] w-[68px] shrink-0 place-items-center max-sm:h-[44px] max-sm:w-[44px] md:h-[92px] md:w-[92px]" aria-hidden>
        {SIGNAL_BOLA[s.kind] && !s.image ? (
          <Bola name={SIGNAL_BOLA[s.kind]!} size={92} className="!h-full !w-full" />
        ) : s.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img loading="lazy" decoding="async" src={s.image} alt="" className={`h-full w-full object-contain ${s.kind === "huevo-casi" || s.kind === "huevo-abierto" ? "egg-wobble" : ""}`} />
        ) : (
          <span className="grid h-full w-full place-items-center rounded-[20px] text-[38px] leading-none max-sm:rounded-[14px] max-sm:text-[26px] md:rounded-[24px] md:text-[48px]" style={{ background: `color-mix(in srgb, ${s.color} 13%, white)` }}>
            {s.emoji}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col md:mt-4">
        <span className="text-[14px] font-semibold max-sm:hidden" style={{ color: `color-mix(in srgb, ${s.color} 58%, black)` }}>
          {s.eyebrow}
        </span>
        <span className="mt-0.5 text-[20px] font-semibold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere] max-sm:mt-0 max-sm:line-clamp-2 max-sm:text-[17px] max-sm:leading-snug max-sm:tracking-[-0.01em] md:text-[22px]">{s.title}</span>
        <span className="mt-1.5 max-sm:hidden text-[15px] leading-snug text-ink-2 [overflow-wrap:anywhere]">{s.text}</span>
        {s.progress !== undefined && (
          <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-black/[.08]">
            <span className="block h-full rounded-full" style={{ width: `${Math.max(3, Math.min(100, s.progress))}%`, background: s.color }} />
          </span>
        )}
        <span className="mt-auto pt-3 max-sm:pt-1.5 text-[16px] font-semibold text-[#0060c2] max-sm:text-[15px] max-sm:font-medium md:pt-4">
          {s.go} <span aria-hidden className="max-sm:hidden">→</span>
        </span>
      </span>
    </Link>
  );
}

function CourseTile({ c }: { c: HomeTile }) {
  return (
    <Link prefetch={false} href={c.href} data-home-course={c.label} className="game-tile tile-row block min-w-0 rounded-[18px]">
      <span className="relative block aspect-[16/9] overflow-hidden rounded-[18px] bg-black/[.04] max-sm:rounded-[12px]">
        <Cover src={c.cover} title={c.title} loading="lazy" className="h-full w-full" />
        {c.pct > 0 && (
          <span className="absolute inset-x-0 bottom-0 h-[5px] bg-black/40">
            <span className="block h-full bg-white" style={{ width: `${c.pct}%` }} />
          </span>
        )}
      </span>
      <span className="block min-w-0">
      <span className="mt-3 block px-1 text-[14px] font-semibold text-[#0060c2] max-sm:hidden">{c.label}</span>
      <span className="line-clamp-2 px-1 text-[18px] leading-snug font-semibold tracking-[-0.01em] max-sm:mt-2 max-sm:px-0.5 max-sm:text-[16px] max-sm:font-medium">{c.title}</span>
      <span className="block px-1 text-[14px] text-ink-2 max-sm:hidden">{c.text}</span>
      </span>
    </Link>
  );
}
