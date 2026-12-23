import Link from "next/link";
import Cover from "@/components/ui/Cover";
import Bola, { type BolaName } from "@/components/ui/Bola";
import { EmojiIcon } from "@/components/ui/EmojiText";
import MobileHead from "@/components/ui/MobileHead";
import Go from "@/components/ui/Go";
import type { Home, HomeHero, HomeSignal } from "@/lib/home/home-rules";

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

/** El Inicio, como la portada de una consola: lo tuyo a lo grande, tres señales y tus cursos. */
export default function HomeView({ home, name = "", master = false }: { home: Home; name?: string; master?: boolean }) {
  return (
    <div className="game-light -mt-1">
      <HomeMobile home={home} name={name} master={master} />
      <HomeDesk home={home} name={name} master={master} />
    </div>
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
            <Bola first name={b.bola} size={116} className="absolute right-2 top-2 !h-auto max-h-[74%] !w-[64%] object-right-top [@media(max-height:620px)]:max-h-[60%]" />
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
        <h1 className="[overflow-wrap:anywhere] text-[60px] font-extrabold leading-[1.05] tracking-[-0.025em] text-[#14161f]">{first || "¡Hola!"}</h1>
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
            <Bola lazy name={b.bola} size={160} className="absolute right-3 top-3 !h-[150px] !w-[150px] object-contain object-right-top" />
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
                <Cover src={h.cover} title={h.title} size="lg" loading="lazy" className="aspect-[16/9] w-full" />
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
