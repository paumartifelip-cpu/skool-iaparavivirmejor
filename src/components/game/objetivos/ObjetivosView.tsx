import Link from "next/link";
import type { ReactNode } from "react";
import ChestCountdown from "@/components/rewards/coins/ChestCountdown";
import Bola, { type BolaName } from "@/components/ui/Bola";
import ObjPage, { BLUE, Card, INK, INK2, MUTE, Progress } from "@/components/game/objetivos/ObjPage";
import { textoIr } from "@/components/game/como-se-abre";
import type { objetivosOf } from "@/lib/game/objetivos-data";
import { serverTime } from "@/lib/rewards/coins";
import { EmojiIcon } from "@/components/ui/EmojiText";

type Todo = Awaited<ReturnType<typeof objetivosOf>>;
/** Solo lo que enseña el resumen (la muestra de /mirar lo rellena con datos inventados). */
export type ResumenDatos = Pick<Todo, "admin" | "next" | "doneCount" | "hoyClosed" | "missionsDone" | "chest" | "chestReady" | "canRescue" | "logrosClosed" | "achievementsTotal"> & {
  current?: Pick<NonNullable<Todo["current"]>, "state" | "goal" | "href" | "go">;
  goals: { length: number };
  daily: { quests: { length: number }; claimedXp: number | null; complete: boolean };
  streak: { current: number; best: number };
  earned: { size: number };
  rank: { label: string; pct: number; top: boolean; left: number };
};

type Tile = {
  n: string;
  icon: string;
  /** La bola de pelo (si hay una para este apartado); si no, el emoji. */
  bola?: BolaName;
  href: string;
  title: string;
  value: ReactNode;
  line: string;
  /** Lo mismo en pocas palabras, para la fila del móvil. */
  corto: ReactNode;
  bg: string;
  bar: string;
  hot?: string;
  progress?: number;
};

/** Casilla jugable estilo Puzles en claro: icono en squircle colorido, acento de color y foco azul PS5. */
function TileCard({ t }: { t: Tile }) {
  return (
    <Link
      href={t.href}
      data-tour-spot={`obj-${t.n}`}
      className="game-tile group relative flex flex-col overflow-hidden rounded-[26px] bg-white p-6 shadow-[0_14px_34px_-16px_rgba(15,23,42,.15)] ring-1 ring-black/[.07]"
    >
      <div className="hidden sm:contents">
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1.5" style={{ background: t.bg }} />
      <div className="flex items-center justify-between gap-3">
        {t.bola ? (
          <Bola name={t.bola} size={56} className="-my-1 -ml-1" />
        ) : (
        <span
          className="relative grid h-12 w-12 place-items-center rounded-[16px] text-[24px] shadow-[0_10px_22px_-8px_rgba(15,23,42,.35)]"
          style={{ background: t.bg }}
          aria-hidden
        >
          <span className="absolute inset-0 rounded-[16px] bg-[radial-gradient(circle_at_30%_15%,rgba(255,255,255,.4),transparent_60%)]" />
          <span className="relative"><EmojiIcon emoji={t.icon} size={32} fallback="objetivos" /></span>
        </span>
        )}
        {t.hot ? (
          <span className="rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[.08em] text-white shadow-sm" style={{ background: t.bg }}>
            {t.hot}
          </span>
        ) : (
          <span className="text-[12px] font-bold tabular-nums tracking-[.16em]" style={{ color: MUTE }}>
            {t.n}
          </span>
        )}
      </div>
      <p className="mt-4 text-[13px] font-bold uppercase tracking-[.08em]" style={{ color: INK2 }}>
        {t.title}
      </p>
      <p className="mt-1 text-[34px] font-bold leading-none tracking-[-0.04em] tabular-nums" style={{ color: INK }}>
        {t.value}
      </p>
      {t.progress !== undefined && (
        <div className="mt-4">
          <Progress value={t.progress} color={t.bar} />
        </div>
      )}
      <p className="mt-4 flex-1 text-[14px] leading-snug" style={{ color: MUTE }}>
        {t.line}
      </p>
      <span className="mt-5 inline-flex items-center gap-1 text-[14px] font-bold transition group-hover:translate-x-1" style={{ color: t.bar }}>
        Entrar <span aria-hidden>→</span>
      </span>
      </div>
    </Link>
  );
}

/** Móvil: una fila de la lista (sin caja): su bola de pelo, el nombre, cómo vas y, si hay algo listo, en azul. */
function Row({ t }: { t: Tile }) {
  return (
    <Link href={t.href} data-tour-spot={`obj-${t.n}`} className="flex min-h-[60px] items-center gap-3 border-b py-2.5 last:border-b-0" style={{ borderColor: "rgba(15,23,42,.08)" }}>
      {t.bola ? (
        <Bola name={t.bola} size={40} />
      ) : (
        <span className="grid h-10 w-10 shrink-0 place-items-center text-[24px] leading-none" aria-hidden>
          <EmojiIcon emoji={t.icon} size={32} fallback="objetivos" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] leading-tight" style={{ color: INK }}>
          {t.title}
        </span>
        <span className="mt-0.5 block truncate text-[14px] leading-snug" style={{ color: MUTE }}>
          {t.corto}
        </span>
      </span>
      {t.hot && (
        <span className="shrink-0 text-[15px] font-medium" style={{ color: BLUE }}>
          {t.hot}
        </span>
      )}
      <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke={MUTE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m9 6 6 6-6 6" />
      </svg>
    </Link>
  );
}

/** Objetivos: el resumen. Qué toca ahora y una casilla jugable por cada apartado. */
export default function ObjetivosView({ o }: { o: ResumenDatos }) {
  // En el móvil, el paso que toca se hace con un solo toque (sin pasar por la página de los pasos)
  const directo = o.current?.state === "ahora" && o.next.href === "/juego/objetivos/pasos" ? { text: o.current.goal, href: o.current.href, go: textoIr(o.current.go) } : o.next;
  const tiles: Tile[] = [
    {
      n: "01",
      icon: "🧭",
      bola: "o-ataque",
      href: "/juego/objetivos/pasos",
      title: "Primeros pasos",
      corto: `${o.doneCount} de ${o.goals.length} hechos`,
      value: `${o.doneCount}/${o.goals.length}`,
      progress: (o.doneCount / o.goals.length) * 100,
      line: o.admin ? "Como administrador lo tienes todo abierto." : o.current ? `Ahora: ${o.current.goal}` : "Todos hechos. Tienes el juego entero abierto.",
      hot: o.current?.state === "reclamar" ? "Premio listo" : undefined,
      bg: "linear-gradient(155deg,#0a84ff,#0051d5)",
      bar: "#0a84ff",
    },
    {
      n: "02",
      icon: "🎯",
      bola: "o-sobre",
      href: "/juego/objetivos/misiones",
      title: "Misiones de hoy",
      corto: o.hoyClosed ?? `${o.missionsDone} de ${o.daily.quests.length} hechas`,
      value: o.hoyClosed ? "Cerrado" : `${o.missionsDone}/${o.daily.quests.length}`,
      progress: o.hoyClosed ? undefined : (o.missionsDone / Math.max(1, o.daily.quests.length)) * 100,
      line: o.hoyClosed ? o.hoyClosed : o.daily.claimedXp !== null ? "Cofre sorpresa abierto. Mañana hay misiones nuevas." : o.daily.complete ? "Hechas. Abre el cofre sorpresa." : "Termínalas y se abre el cofre sorpresa del día.",
      hot: !o.hoyClosed && o.daily.complete && o.daily.claimedXp === null ? "Cofre listo" : undefined,
      bg: "linear-gradient(155deg,#7c3aed,#4c1d95)",
      bar: "#7c3aed",
    },
    {
      n: "03",
      icon: "🎁",
      bola: "o-cofre",
      href: "/juego/objetivos/cofre",
      title: "Cofre gratis",
      corto: o.hoyClosed ? o.hoyClosed : o.chest ? <>Listo en <ChestCountdown readyAt={o.chest} serverNow={serverTime()} /></> : "Listo",
      value: o.hoyClosed ? "Cerrado" : o.chest ? <ChestCountdown readyAt={o.chest} serverNow={serverTime()} /> : "Listo",
      line: o.hoyClosed ? o.hoyClosed : o.chest ? "Falta para el siguiente." : "Ábrelo: monedas, un ataque extra, un protector o un sobre.",
      hot: o.chestReady ? "Ábrelo" : undefined,
      bg: "linear-gradient(155deg,#f59e0b,#b45309)",
      bar: "#d97706",
    },
    {
      n: "04",
      icon: "🥚",
      bola: "o-racha",
      href: "/juego/objetivos/racha",
      title: "Racha y huevo",
      corto: `${o.streak.current} ${o.streak.current === 1 ? "día seguido" : "días seguidos"}`,
      value: `${o.streak.current} ${o.streak.current === 1 ? "día" : "días"}`,
      line: o.canRescue ? "Ayer no entraste: puedes rescatarla." : `Tu mejor racha: ${o.streak.best} ${o.streak.best === 1 ? "día" : "días"}.`,
      hot: o.canRescue ? "Rescátala" : undefined,
      bg: "linear-gradient(155deg,#f97316,#c2410c)",
      bar: "#ea580c",
    },
    {
      n: "05",
      icon: "🏅",
      bola: "o-escudo",
      href: "/juego/objetivos/logros",
      title: "Logros",
      corto: o.logrosClosed ?? `${o.earned.size} de ${o.achievementsTotal} medallas`,
      value: o.logrosClosed ? "Cerrado" : `${o.earned.size}/${o.achievementsTotal}`,
      progress: o.logrosClosed ? undefined : (o.earned.size / o.achievementsTotal) * 100,
      line: o.logrosClosed ?? "Medallas por aprender, coleccionar, la racha y la comunidad.",
      bg: "linear-gradient(155deg,#10b981,#047857)",
      bar: "#059669",
    },
    {
      n: "06",
      icon: "🛂",
      bola: "o-pauntos",
      href: "/juego/pasaporte",
      title: "Pasaporte",
      corto: o.rank.label,
      value: o.rank.label,
      progress: o.rank.pct,
      line: o.rank.top ? "Has llegado al nivel más alto." : `Te faltan ${o.rank.left} Paúntos para el siguiente nivel.`,
      bg: "linear-gradient(155deg,#c8a24a,#785510)",
      bar: "#b48a28",
    },
    {
      n: "07",
      icon: "🧩",
      bola: "o-lote",
      href: "/juego/retos",
      title: "Puzles",
      corto: "Cambia tus personajes repetidos",
      value: "Repes",
      line: "Entrega cartas repetidas de tus personajes y cámbialas por monedas o sobres.",
      bg: "linear-gradient(155deg,#06b6d4,#0369a1)",
      bar: "#0284c7",
    },
    {
      n: "08",
      icon: "🏆",
      bola: "o-trofeo",
      href: "/juego/temporada",
      title: "Temporada",
      corto: "Gana el equipo con más países",
      value: "13 semanas",
      line: "Gana el equipo con más países al final: sobres dorados, monedas y personajes exclusivos.",
      bg: "linear-gradient(155deg,#a855f7,#6d28d9)",
      bar: "#7c3aed",
    },
  ];

  return (
    <ObjPage
      title="Tus objetivos"
      text="Todo lo que puedes desbloquear y ganar en la escuela. Empieza por la siguiente jugada o elige un apartado."
      emoji="🎯"
      bola="b-objetivos"
      accent="linear-gradient(155deg,#0a84ff,#6366f1)"
    >
      <div data-tour-spot="obj-siguiente">
      <Card
        className="relative flex flex-wrap items-center justify-between gap-6 overflow-hidden p-7 max-sm:hidden sm:p-8"
        tone="linear-gradient(135deg, #0a84ff 0%, #3b5bdb 100%)"
      >
        <div className="min-w-[240px] max-w-[620px] flex-1 text-white">
          <p className="text-[12px] font-bold uppercase tracking-[.22em] text-white/75">
            Siguiente jugada
          </p>
          <p className="mt-1.5 text-[24px] font-bold leading-tight tracking-[-0.02em] sm:text-[28px]">
            {o.next.text}
          </p>
        </div>
        <Link href={o.next.href} className="ps-sel rounded-full bg-white px-7 py-3.5 text-[15px] font-bold text-[#0b2a6b] shadow-lg">
          {o.next.go}
        </Link>
      </Card>
      {/* Móvil: lo que toca ahora y el único botón de la pantalla */}
      <Card className="p-4 sm:hidden">
        <p className="text-[14px]" style={{ color: MUTE }}>
          Ahora toca
        </p>
        <p className="mt-0.5 text-[19px] leading-snug" style={{ color: INK }}>
          {directo.text}
        </p>
        <Link href={directo.href} className="mt-4 flex min-h-12 items-center justify-center rounded-full px-5 text-[17px] font-semibold text-white" style={{ background: BLUE }}>
          {directo.go}
        </Link>
      </Card>
      </div>

      {/* Móvil: dos listas limpias (sin cajas, con la bola de pelo de cada apartado), como en las apps del móvil */}
      <div className="mt-8 space-y-8 sm:hidden">
        {(
          [
            ["Cada día", ["02", "03", "04"]],
            ["Tu camino", ["01", "05", "06", "07", "08"]],
          ] as const
        ).map(([title, ns]) => (
          <section key={title}>
            <h2 className="text-[18px] font-normal" style={{ color: INK }}>
              {title}
            </h2>
            <div className="mt-1">
              {ns.map((n) => {
                const t = tiles.find((x) => x.n === n)!;
                return <Row key={n} t={t} />;
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-8 grid gap-5 max-sm:hidden sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t) => (
          <TileCard key={t.n} t={t} />
        ))}
      </div>

      <p className="mt-10 text-center text-[14px] max-sm:mt-6" style={{ color: MUTE }}>
        <span className="max-sm:hidden">¿Dudas con las reglas? </span>
        <Link href="/juego/como" className="max-sm:inline-flex max-sm:min-h-12 max-sm:items-center max-sm:text-[16px] max-sm:font-normal max-sm:no-underline font-semibold underline underline-offset-4" style={{ color: BLUE }}>
          Cómo se juega
        </Link>
      </p>
    </ObjPage>
  );
}
