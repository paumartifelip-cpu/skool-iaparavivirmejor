import Link from "next/link";
import Cover from "@/components/ui/Cover";
import Bola, { type BolaName } from "@/components/ui/Bola";
import EmojiText, { EmojiIcon } from "@/components/ui/EmojiText";
import MobileHead from "@/components/ui/MobileHead";
import Go from "@/components/ui/Go";
import type { Home, HomeHero, HomeSignal, HomeTile } from "@/lib/home/home-rules";

/** Títulos de sección: en el móvil, finos y de tamaño normal (como PlayStation y Nintendo) */
const H2 = "text-[22px] font-semibold tracking-[-0.02em] max-sm:text-[19px] max-sm:font-medium max-sm:tracking-[-0.01em]";
/** Quita el emoji del principio de cada trozo («🔥 2 días seguidos» → «2 días seguidos») */
const plain = (line: string) =>
  line
    .split(" · ")
    .map((b) => b.replace(/^(\p{Extended_Pictographic}|\uFE0F|\u200D)+\s*/u, ""))
    .join(" · ");

/** Si una señal no tiene icono propio, el de su grupo (los emojis ya no se pintan; las banderas sí). */
const GROUP_BOLA: Record<string, BolaName | undefined> = {
  comunidad: "comunidad",
  perfil: "miembros",
  clase: "calendario",
  pais: "juego",
  premio: "o-sobre",
  racha: "o-racha",
  paso: "objetivos",
  logro: "cursos",
  avance: "cursos",
};

/** Las señales de «Para ti, hoy» que tienen su bola de pelo (las demás, su icono o su bandera). */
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
export default function HomeView({ home, name = "", master = false }: { home: Home; name?: string; master?: boolean }) {
  return (
    <div className="game-light -mt-1">
      <HomeMobile home={home} name={name} master={master} />
      <HomeDesk home={home} name={name} master={master} />
      <div className="pc-hide max-sm:hidden">
      <header className="cr-rise">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] [overflow-wrap:anywhere] max-sm:text-[24px] max-sm:tracking-[-0.02em] sm:text-[40px]">{home.hello}</h1>
        <p className="mt-0.5 text-[15px] text-ink-2 max-sm:hidden sm:mt-1 sm:text-[16px]"><EmojiText text={home.line} size={20} /></p>
        {/* En el móvil, una línea gris discreta, sin chapas ni emojis */}
        <p className="mt-1 text-mute max-sm:text-[15px] sm:hidden">{plain(home.line)}</p>
      </header>

      <div data-tour-spot="inicio-ahora" className="mt-4 max-sm:mt-5 sm:mt-6">
        <Hero h={home.hero} />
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
          {h.cover ? <Cover src={h.cover} title={h.title} size="lg" loading="eager" className="aspect-[2/1] w-full sm:aspect-[16/9]" /> : <div className="grid w-full place-items-center py-3 text-[92px] leading-none sm:aspect-[16/9] sm:py-0 sm:text-[150px]"><EmojiIcon emoji={h.emoji} size={150} fallback="cursos" className="max-sm:!h-[92px] max-sm:!w-[92px]" /></div>}
        </div>
      </div>
    </section>
  );
}

/** Móvil: el objeto (sin bolita) de cada aviso de «Para ti, hoy»; los demás, con su emoji. */
const SIGNAL_OBJ: Record<string, BolaName | undefined> = {
  "rescate-racha": "o-racha",
  "racha-nueva": "o-racha",
  "premio-paso": "o-trofeo",
  certificado: "o-trofeo",
  "cofre-misiones": "o-cofre",
  cofre: "o-cofre",
  album: "o-sobre",
  sobres: "o-sobre",
  misiones: "o-trofeo",
  defensa: "o-escudo",
  "rescate-pais": "o-escudo",
  ataque: "o-ataque",
};

/** Los 4 bloques de color del Inicio en el móvil (maqueta B de Pau): una bolita grande y una palabra. */
/** Colores pensados también para daltónicos (Pau lo es, 17-12-2026): naranja, azul oscuro, azul cielo y amarillo
 *  se distinguen por lo claros u oscuros que son, no solo por el tono. Nada de lila junto a azul ni rosa junto a verde. */
type Block = { href: string; label: string; bola: BolaName; bg: string; dark?: boolean; ink?: string };
const BLOCKS: Block[] = [
  { href: "/classroom", label: "Aprender", bola: "b-aprender", bg: "#cf5a2a" },
  { href: "/juego", label: "Jugar", bola: "b-jugar", bg: "#2853b0" },
  { href: "/community", label: "Comunidad", bola: "b-comunidad", bg: "#5db8ea", ink: "#0b2540" },
  { href: "/album", label: "Mis premios", bola: "b-premios", bg: "#f7d150", dark: true },
];
/** En Master no hay juego: Calendario y Miembros en su lugar. */
const BLOCKS_MASTER: Block[] = [
  BLOCKS[0],
  BLOCKS[2],
  { href: "/calendar", label: "Calendario", bola: "b-calendario", bg: "#2853b0" },
  { href: "/members", label: "Miembros", bola: "b-equipo", bg: "#f7d150", dark: true },
];

/** Título de sección del móvil: 20 px, negrita. */
const H2M = "[font-size:20px] font-extrabold leading-tight tracking-[-0.01em] text-[#14161f]";

/** Lo único que puede subir encima de los bloques en el móvil: algo que de verdad no puede esperar (premio, cofre, clase hoy…). */
const URGENT = new Set(["defensa", "directo", "premio-paso", "cofre-misiones", "cofre", "pasaporte", "sobres", "album", "rescate-racha", "huevo-abierto", "certificado"]);
const urgentOf = (signals: HomeSignal[]) => signals.find((s) => URGENT.has(s.kind) || (s.kind === "clase" && s.score >= 84));

/**
 * El Inicio en el móvil, como una consola (Pau: «muy pocas cosas por pantalla»): saludo grande en dos líneas, como mucho
 * UN aviso fino si algo no puede esperar, 4 bloques de color y «Sigue donde lo dejaste». Lo demás llega por la campana.
 */
function HomeMobile({ home, name, master }: { home: Home; name: string; master: boolean }) {
  const first = name.trim().split(/\s+/)[0] || "";
  const urgent = urgentOf(home.signals);
  return (
    <div className="px-1 sm:hidden">
      <MobileHead eyebrow="Hola," title={first || "¡Hola!"} />
      {urgent && <UrgentRow s={urgent} />}
      <nav aria-label="Apartados" className="grid grid-cols-2 gap-3">
        {(master ? BLOCKS_MASTER : BLOCKS).map((b) => (
          <Link
            key={b.href}
            href={b.href}
            prefetch={false}
            data-tour-block={b.href}
            className="relative block aspect-[1/0.92] max-h-[170px] w-full overflow-hidden rounded-[28px] active:brightness-95 [@media(max-height:620px)]:aspect-[5/4]"
            style={{ background: b.bg, color: b.ink ?? (b.dark ? "#3b2a00" : "#fff") }}
          >
            <span aria-hidden className="absolute -right-[30px] -top-[40px] h-[150px] w-[150px] rounded-full bg-white/[.14]" />
            <Bola name={b.bola} size={116} className="absolute right-2 top-2 !h-auto max-h-[74%] !w-[64%] object-right-top [@media(max-height:620px)]:max-h-[60%]" />
            <span className="absolute bottom-4 left-[18px] [font-size:22px] font-extrabold leading-none tracking-[-0.01em] max-[379px]:left-4 max-[379px]:[font-size:20px] max-[300px]:bottom-3 max-[300px]:left-3 max-[300px]:[font-size:16px]">{b.label}</span>
          </Link>
        ))}
      </nav>
      <section data-tour-spot="inicio-ahora" className="mt-7 [@media(max-height:620px)]:mt-5">
        <ContinueCard h={home.hero} />
      </section>
    </div>
  );
}

/** El aviso que no puede esperar: una fila blanca y fina encima de los bloques (el objeto, una frase y la flecha). */
function UrgentRow({ s }: { s: HomeSignal }) {
  return (
    <Link
      prefetch={false}
      href={s.href}
      data-tour-spot="inicio-senales"
      data-home-signal={s.kind}
      className="-mt-2 mb-4 flex min-h-[56px] items-center gap-3 rounded-[20px] bg-white py-1.5 pl-2 pr-2.5 active:bg-white/70"
    >
      <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-[13px] text-[22px] leading-none" style={{ background: `color-mix(in srgb, ${s.color} 12%, white)` }}>
        {s.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img loading="lazy" decoding="async" src={s.image} alt="" className="h-full w-full object-contain" />
        ) : SIGNAL_OBJ[s.kind] ? (
          <Bola name={SIGNAL_OBJ[s.kind]!} size={30} />
        ) : (
          <EmojiIcon emoji={s.emoji} size={30} fallback={GROUP_BOLA[s.group] ?? "inicio"} flags />
        )}
      </span>
      {/* En dos líneas si no cabe (móvil pequeño o letra grande): antes se cortaba en «Tienes un pre…» */}
      <span className="min-w-0 flex-1 line-clamp-2 [font-size:16px] font-bold leading-snug text-[#14161f]">{s.title}</span>
      <span className="shrink-0 [font-size:15px] font-semibold text-[#d4500c] max-[300px]:hidden">{s.go}</span>
    </Link>
  );
}

/** «Sigue donde lo dejaste»: la portada entera (16:9, sin recortar), el nombre, cómo vas y una flecha. Toda la tarjeta se toca. */
function ContinueCard({ h }: { h: HomeHero }) {
  const pct = h.progress?.total ? Math.round((h.progress.done / h.progress.total) * 100) : 0;
  const started = !!h.progress && h.progress.done > 0;
  return (
    <>
      <h2 className={H2M}>{started ? "Sigue donde lo dejaste" : h.eyebrow}</h2>
      <Link href={h.href} data-home-hero={h.kind} className="mt-3 flex items-center gap-3.5 rounded-[28px] bg-white py-3 pl-3 pr-3.5 active:bg-white/70">
        {/* Con la letra del teléfono muy grande (pantalla de menos de 300 px), sin portada: si no, el nombre quedaba en «Em-pie…» */}
        <span className="block w-[38%] max-w-[150px] shrink-0 overflow-hidden rounded-[18px] bg-black/[.04] max-[300px]:hidden">
          {h.cover ? (
            <Cover src={h.cover} title={h.title} size="sm" loading="eager" className="aspect-[16/9] w-full" />
          ) : (
            <span className="grid aspect-[16/9] w-full place-items-center bg-[#eef0f6] text-[40px] leading-none"><EmojiIcon emoji={h.emoji} size={48} fallback="cursos" /></span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 [font-size:18px] font-bold leading-snug text-[#14161f] [overflow-wrap:break-word] hyphens-auto">{h.title}</span>
          <span className="mt-0.5 block truncate [font-size:15px] text-[#6b7080]">{started ? `${h.progress!.done} de ${h.progress!.total} lecciones` : h.go}</span>
          {started && (
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[#ececf2]">
              <span className="block h-full rounded-full bg-[#1fb578]" style={{ width: `${Math.max(4, pct)}%` }} />
            </span>
          )}
        </span>
        <Go />
      </Link>
    </>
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
            <EmojiIcon emoji={s.emoji} size={56} fallback={GROUP_BOLA[s.group] ?? "inicio"} flags className="max-sm:!h-7 max-sm:!w-7" />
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

/**
 * Ordenador (con data-pc; Pau, 17-12-2026): el Inicio del móvil, a lo ancho. Saludo grande en dos líneas,
 * los 4 bloques de color en una fila y, debajo, «Sigue donde lo dejaste» y «Para ti, hoy» en lista.
 */
function HomeDesk({ home, name, master }: { home: Home; name: string; master: boolean }) {
  const first = name.trim().split(/\s+/)[0] || "";
  const h = home.hero;
  const pct = h.progress?.total ? Math.round((h.progress.done / h.progress.total) * 100) : 0;
  const started = !!h.progress && h.progress.done > 0;
  const H = "text-[24px] font-extrabold leading-tight tracking-[-0.01em] text-[#14161f]";
  return (
    <div className="pc-only-block">
      <header className="mb-9">
        <p className="text-[28px] font-medium leading-tight text-[#6b7080]">Hola,</p>
        <h1 className="text-[60px] font-extrabold leading-[1.05] tracking-[-0.025em] text-[#14161f]">{first || "¡Hola!"}</h1>
      </header>
      <nav aria-label="Apartados" className="grid grid-cols-2 gap-4 min-[1200px]:grid-cols-4 min-[1200px]:gap-5">
        {(master ? BLOCKS_MASTER : BLOCKS).map((b) => (
          <Link
            key={b.href}
            href={b.href}
            prefetch={false}
            data-tour-block={b.href}
            className="relative block h-[200px] overflow-hidden rounded-[32px] transition-[filter] hover:brightness-[1.04] min-[1200px]:h-[232px]"
            style={{ background: b.bg, color: b.ink ?? (b.dark ? "#3b2a00" : "#fff") }}
          >
            <span aria-hidden className="absolute -right-[40px] -top-[50px] h-[200px] w-[200px] rounded-full bg-white/[.14]" />
            <Bola name={b.bola} size={160} className="absolute right-3 top-3 !h-[150px] !w-[150px] object-contain object-right-top" />
            <span className="absolute bottom-6 left-6 text-[28px] font-extrabold leading-none tracking-[-0.01em]">{b.label}</span>
          </Link>
        ))}
      </nav>
      <div className="mt-11 grid grid-cols-1 gap-8 min-[1200px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section data-tour-spot="inicio-ahora">
          <h2 className={H}>{started ? "Sigue donde lo dejaste" : h.eyebrow}</h2>
          <Link href={h.href} data-home-hero={h.kind} className="mt-4 flex items-center gap-6 rounded-[28px] bg-white p-4 pr-6 hover:bg-white/80">
            <span className="block w-[48%] shrink-0 overflow-hidden rounded-[20px] bg-black/[.04]">
              {h.cover ? (
                <Cover src={h.cover} title={h.title} size="lg" loading="eager" className="aspect-[16/9] w-full" />
              ) : (
                <span className="grid aspect-[16/9] w-full place-items-center bg-[#eef0f6]"><EmojiIcon emoji={h.emoji} size={72} fallback="cursos" /></span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-[26px] font-extrabold leading-tight tracking-[-0.01em] text-[#14161f]">{h.title}</span>
              <span className="mt-1.5 block text-[17px] text-[#6b7080]">{started ? `${h.progress!.done} de ${h.progress!.total} lecciones` : h.go}</span>
              {started && (
                <span className="mt-3 block h-2 overflow-hidden rounded-full bg-[#ececf2]">
                  <span className="block h-full rounded-full bg-[#1fb578]" style={{ width: `${Math.max(4, pct)}%` }} />
                </span>
              )}
              <span className="mt-5 inline-flex h-12 items-center rounded-full bg-[#cf5a2a] px-6 text-[17px] font-bold text-white">Seguir</span>
            </span>
          </Link>
        </section>
        <section data-tour-spot="inicio-senales">
          <h2 className={H}>Para ti, hoy</h2>
          <div className="mt-4 overflow-hidden rounded-[28px] bg-white px-2">
            {home.signals.slice(0, 4).map((s, i) => (
              <Link key={s.kind} href={s.href} prefetch={false} data-home-signal={s.kind} className={`flex min-h-[76px] items-center gap-4 px-3 py-3 hover:bg-black/[.02] ${i ? "border-t border-black/[.06]" : ""}`}>
                <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-[14px]" style={{ background: `color-mix(in srgb, ${s.color} 12%, white)` }}>
                  {s.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img loading="lazy" decoding="async" src={s.image} alt="" className="h-full w-full object-contain" />
                  ) : SIGNAL_OBJ[s.kind] ? (
                    <Bola name={SIGNAL_OBJ[s.kind]!} size={34} />
                  ) : (
                    <EmojiIcon emoji={s.emoji} size={30} fallback={GROUP_BOLA[s.group] ?? "inicio"} flags />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[18px] font-bold text-[#14161f]">{s.title}</span>
                  <span className="block truncate text-[15px] text-[#6b7080]">{s.go}</span>
                </span>
                <Go />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
