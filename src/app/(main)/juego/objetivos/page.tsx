import Link from "next/link";
import type { ReactNode } from "react";
import ChestCountdown from "@/components/rewards/coins/ChestCountdown";
import ObjPage, { BLUE, Card, INK, INK2, MUTE, Progress } from "@/components/game/objetivos/ObjPage";
import { comoSeAbre, textoIr } from "@/components/game/como-se-abre";
import { objetivosOf } from "@/lib/game/objetivos-data";
import { FILA, FILA_ITEM } from "@/components/game/fila";
import { serverTime } from "@/lib/rewards/coins";

export const metadata = { title: "Objetivos" };

type Tile = {
  n: string;
  icon: string;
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
        <span
          className="relative grid h-12 w-12 place-items-center rounded-[16px] text-[24px] shadow-[0_10px_22px_-8px_rgba(15,23,42,.35)]"
          style={{ background: t.bg }}
          aria-hidden
        >
          <span className="absolute inset-0 rounded-[16px] bg-[radial-gradient(circle_at_30%_15%,rgba(255,255,255,.4),transparent_60%)]" />
          <span className="relative">{t.icon}</span>
        </span>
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

/** Móvil: una tarjeta de la fila que se desliza (icono grande, nombre y cómo vas). */
function MiniTile({ t }: { t: Tile }) {
  return (
    <Link href={t.href} data-tour-spot={`obj-${t.n}`} className={`${FILA_ITEM} flex w-[44%] flex-col rounded-[22px] bg-white p-4 ring-1 ring-black/[.07]`}>
      <span className="grid h-14 w-14 place-items-center rounded-[18px] text-[28px]" style={{ background: t.bg }} aria-hidden>
        {t.icon}
      </span>
      <span className="mt-3 block text-[18px] font-bold leading-tight" style={{ color: INK }}>
        {t.title}
      </span>
      <span className={`mt-1 block text-[16px] leading-snug ${t.hot ? "font-bold" : ""}`} style={{ color: t.hot ? t.bar : INK2 }}>
        {t.hot ?? t.corto}
      </span>
    </Link>
  );
}

/** Objetivos: el resumen. Qué toca ahora y una casilla jugable por cada apartado. */
export default async function ObjetivosPage() {
  const o = await objetivosOf();
  const cofre = comoSeAbre(o.current, o.goals.find((g) => g.opens === "tienda")?.id);
  // En el móvil, el paso que toca se hace con un solo toque (sin pasar por la página de los pasos)
  const directo = o.current?.state === "ahora" && o.next.href === "/juego/objetivos/pasos" ? { text: o.current.goal, href: o.current.href, go: textoIr(o.current.go) } : o.next;
  const tiles: Tile[] = [
    {
      n: "01",
      icon: "🧭",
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
      href: "/juego/objetivos/misiones",
      title: "Misiones de hoy",
      corto: `${o.missionsDone} de ${o.daily.quests.length} hechas`,
      value: `${o.missionsDone}/${o.daily.quests.length}`,
      progress: (o.missionsDone / Math.max(1, o.daily.quests.length)) * 100,
      line: o.daily.claimedXp !== null ? "Cofre sorpresa abierto. Mañana hay misiones nuevas." : o.daily.complete ? "Hechas. Abre el cofre sorpresa." : "Termínalas y se abre el cofre sorpresa del día.",
      hot: o.daily.complete && o.daily.claimedXp === null ? "Cofre listo" : undefined,
      bg: "linear-gradient(155deg,#7c3aed,#4c1d95)",
      bar: "#7c3aed",
    },
    {
      n: "03",
      icon: "🎁",
      href: "/juego/objetivos/cofre",
      title: "Cofre gratis",
      corto: !o.shopOpen ? cofre.text : o.chest ? <>Listo en <ChestCountdown readyAt={o.chest} serverNow={serverTime()} /></> : "Listo",
      value: !o.shopOpen ? "Cerrado" : o.chest ? <ChestCountdown readyAt={o.chest} serverNow={serverTime()} /> : "Listo",
      line: !o.shopOpen ? `Se abre con el paso ${o.shopStep} de los Primeros pasos.` : o.chest ? "Falta para el siguiente." : "Ábrelo: monedas, un ataque extra, un protector o un sobre.",
      hot: o.chestReady ? "Ábrelo" : undefined,
      bg: "linear-gradient(155deg,#f59e0b,#b45309)",
      bar: "#d97706",
    },
    {
      n: "04",
      icon: "🥚",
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
      href: "/juego/objetivos/logros",
      title: "Logros",
      corto: `${o.earned.size} de ${o.achievementsTotal} medallas`,
      value: `${o.earned.size}/${o.achievementsTotal}`,
      progress: (o.earned.size / o.achievementsTotal) * 100,
      line: "Medallas por aprender, coleccionar, la racha y la comunidad.",
      bg: "linear-gradient(155deg,#10b981,#047857)",
      bar: "#059669",
    },
    {
      n: "06",
      icon: "🛂",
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
      <Card className="p-5 text-white sm:hidden" tone="linear-gradient(135deg, #0a84ff 0%, #3b5bdb 100%)">
        <p className="text-[24px] font-bold leading-tight tracking-[-0.02em]">{directo.text}</p>
        <Link href={directo.href} className="mt-4 flex min-h-14 items-center justify-center rounded-full bg-white px-5 text-[17px] font-bold text-[#0b2a6b]">
          {directo.go}
        </Link>
      </Card>
      </div>

      {/* Móvil: dos filas que se deslizan de lado, como en las apps de cine */}
      <div className="mt-7 space-y-6 sm:hidden">
        {(
          [
            ["Cada día", ["02", "03", "04"]],
            ["Tu camino", ["01", "05", "06", "07", "08"]],
          ] as const
        ).map(([title, ns]) => (
          <section key={title}>
            <h2 className="text-[23px] font-bold tracking-[-0.02em]" style={{ color: INK }}>
              {title}
            </h2>
            <div className={`mt-3 ${FILA}`}>
              {ns.map((n) => {
                const t = tiles.find((x) => x.n === n)!;
                return <MiniTile key={n} t={t} />;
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
        <Link href="/juego/como" className="max-sm:inline-flex max-sm:min-h-12 max-sm:items-center max-sm:text-[18px] font-semibold underline underline-offset-4" style={{ color: BLUE }}>
          Cómo se juega
        </Link>
      </p>
    </ObjPage>
  );
}
