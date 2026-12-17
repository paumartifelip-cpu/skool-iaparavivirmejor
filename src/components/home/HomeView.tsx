import Link from "next/link";
import Cover from "@/components/ui/Cover";
import type { Home, HomeHero, HomeSignal, HomeTile } from "@/lib/home/home-rules";

/** El Inicio, como la portada de una consola: lo tuyo a lo grande, tres señales y tus cursos. */
export default function HomeView({ home }: { home: Home }) {
  return (
    <div className="game-light -mt-1">
      <header className="cr-rise">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-[40px]">{home.hello}</h1>
        <p className="mt-0.5 text-[15px] text-ink-2 max-sm:hidden sm:mt-1 sm:text-[16px]">{home.line}</p>
        {/* En el móvil, cada dato en su chapa, en una fila que se desliza de lado */}
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:hidden">
          {home.line.split(" · ").map((bit) => (
            <span key={bit} className="shrink-0 whitespace-nowrap rounded-full bg-black/[.06] px-4 py-2 text-[16px] font-semibold text-ink">
              {bit}
            </span>
          ))}
        </div>
      </header>

      <div data-tour-spot="inicio-ahora" className="mt-4 sm:mt-6">
        <div className="max-sm:hidden">
          <Hero h={home.hero} />
        </div>
        <HeroMobile h={home.hero} />
      </div>

      <section data-tour-spot="inicio-senales" className="mt-10 max-sm:mt-7">
        <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Para ti, hoy</h2>
        {/* Móvil: fila que se desliza de lado (se ve asomar la siguiente) */}
        <div className={`mt-4 grid grid-cols-1 gap-4 no-scrollbar max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4 max-sm:gap-3 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-1 md:gap-6 ${home.signals.length > 2 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          {home.signals.map((s) => (
            <Signal key={s.kind} s={s} />
          ))}
        </div>
      </section>

      {home.courses.length > 0 && (
        <section data-tour-spot="inicio-cursos" className="mt-11 max-sm:mt-8">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Tus cursos</h2>
            <Link prefetch={false} href="/classroom" className="shrink-0 text-[15px] font-semibold text-[#0071e3] hover:underline max-sm:min-h-12 max-sm:content-center max-sm:pl-4">
              Ver todos
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-7 no-scrollbar max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4 max-sm:gap-3 max-sm:overflow-x-auto max-sm:px-4 sm:grid-cols-2 md:grid-cols-3">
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
          <Link href={h.href} className="ps-sel ps-big mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-9 py-3.5 max-sm:min-h-[62px] max-sm:px-4 max-sm:font-bold text-center text-[18px] sm:mt-6 sm:py-4 font-semibold text-white sm:w-auto">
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
 * Móvil: una portada protagonista, como en las apps de series. La imagen grande, el título encima,
 * una línea con cómo vas y un botón blanco ancho. Sin desenfoques (frenan el móvil).
 */
function HeroMobile({ h }: { h: HomeHero }) {
  const pct = h.progress?.total ? Math.round((h.progress.done / h.progress.total) * 100) : 0;
  const started = !!h.progress && h.progress.done > 0;
  return (
    <section data-home-hero={h.kind} className="overflow-hidden rounded-[26px] bg-[#141414] text-white sm:hidden">
      <Link href={h.href} className="relative block" aria-hidden tabIndex={-1}>
        {h.cover ? (
          <Cover src={h.cover} title={h.title} size="lg" loading="eager" className="aspect-[4/3] w-full [@media(max-height:620px)]:aspect-[16/9]" />
        ) : (
          <span className="grid aspect-[16/10] w-full place-items-center bg-[linear-gradient(160deg,#2b3a67,#141414)] text-[96px] leading-none">{h.emoji}</span>
        )}
        <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#141414] to-transparent" />
      </Link>
      <div className="relative -mt-16 px-5 pb-5">
        <h2 className="text-balance text-[28px] font-bold leading-[1.08] tracking-[-0.03em] [overflow-wrap:anywhere]">{h.title}</h2>
        <p className="mt-2 text-[17px] font-medium text-white/80">
          {started ? `${h.progress!.done} de ${h.progress!.total} lecciones` : h.eyebrow}
        </p>
        {started && (
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(3, pct)}%` }} />
          </div>
        )}
        <Link href={h.href} className="mt-4 flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-full bg-white px-4 text-center text-[19px] font-bold text-black active:bg-white/85">
          <span aria-hidden>▶</span> {h.go}
        </Link>
        {h.note && <p className="mt-3 text-center text-[16px] font-medium text-white/75">{h.note}</p>}
      </div>
    </section>
  );
}

function Signal({ s }: { s: HomeSignal }) {
  return (
    <Link
      prefetch={false}
      href={s.href}
      data-home-signal={s.kind}
      className="game-tile tile-row relative flex min-w-0 gap-4 overflow-hidden rounded-[24px] bg-white p-5 max-sm:w-[78%] max-sm:shrink-0 max-sm:snap-start max-sm:flex-col max-sm:gap-3 max-sm:p-4 max-sm:shadow-none shadow-[0_14px_34px_-18px_rgba(15,23,42,.22)] ring-1 ring-black/[.06] md:flex-col md:gap-0 md:p-6"
    >
      <span className="grid h-[68px] w-[68px] shrink-0 place-items-center max-sm:h-[56px] max-sm:w-[56px] md:h-[92px] md:w-[92px]" aria-hidden>
        {s.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img loading="lazy" decoding="async" src={s.image} alt="" className={`h-full w-full object-contain ${s.kind === "huevo-casi" || s.kind === "huevo-abierto" ? "egg-wobble" : ""}`} />
        ) : (
          <span className="grid h-full w-full place-items-center rounded-[20px] text-[38px] leading-none md:rounded-[24px] md:text-[48px]" style={{ background: `color-mix(in srgb, ${s.color} 13%, white)` }}>
            {s.emoji}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col md:mt-4">
        <span className="text-[14px] font-semibold max-sm:hidden" style={{ color: `color-mix(in srgb, ${s.color} 58%, black)` }}>
          {s.eyebrow}
        </span>
        <span className="mt-0.5 text-[20px] font-semibold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere] max-sm:mt-0 max-sm:line-clamp-2 max-sm:min-h-[2.5em] md:text-[22px]">{s.title}</span>
        <span className="mt-1.5 max-sm:hidden text-[15px] leading-snug text-ink-2 [overflow-wrap:anywhere]">{s.text}</span>
        {s.progress !== undefined && (
          <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-black/[.08]">
            <span className="block h-full rounded-full" style={{ width: `${Math.max(3, Math.min(100, s.progress))}%`, background: s.color }} />
          </span>
        )}
        <span className="mt-auto pt-3 max-sm:pt-2 text-[16px] font-semibold text-[#0060c2] md:pt-4">
          {s.go} <span aria-hidden>→</span>
        </span>
      </span>
    </Link>
  );
}

function CourseTile({ c }: { c: HomeTile }) {
  return (
    <Link prefetch={false} href={c.href} data-home-course={c.label} className="game-tile tile-row block min-w-0 rounded-[18px] max-sm:w-[72%] max-sm:shrink-0 max-sm:snap-start">
      <span className="relative block aspect-[16/9] overflow-hidden rounded-[18px] bg-black/[.04] max-sm:rounded-[14px]">
        <Cover src={c.cover} title={c.title} loading="lazy" className="h-full w-full" />
        {/* Móvil: la etiqueta («El que sigue»…) va encima de la portada, pequeña */}
        <span className="absolute left-2 top-2 rounded-full bg-white px-2.5 py-1 text-[14px] font-semibold leading-none text-[#0060c2] sm:hidden">{c.label}</span>
        {c.pct > 0 && (
          <span className="absolute inset-x-0 bottom-0 h-[5px] bg-black/40">
            <span className="block h-full bg-white" style={{ width: `${c.pct}%` }} />
          </span>
        )}
      </span>
      <span className="block min-w-0">
      <span className="mt-3 block px-1 text-[14px] font-semibold text-[#0060c2] max-sm:hidden">{c.label}</span>
      <span className="line-clamp-2 px-1 text-[18px] leading-snug font-semibold tracking-[-0.01em] max-sm:mt-2">{c.title}</span>
      <span className="block px-1 text-[14px] text-ink-2 max-sm:hidden">{c.text}</span>
      </span>
    </Link>
  );
}
