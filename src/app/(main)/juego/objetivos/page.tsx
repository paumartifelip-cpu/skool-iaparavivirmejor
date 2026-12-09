import Link from "next/link";
import type { ReactNode } from "react";
import ChestCountdown from "@/components/rewards/coins/ChestCountdown";
import ObjPage, { BLUE, BLUE_SOFT, Card, INK, INK2, MUTE, Progress } from "@/components/game/objetivos/ObjPage";
import { objetivosOf } from "@/lib/game/objetivos-data";
import { serverTime } from "@/lib/rewards/coins";

export const metadata = { title: "Objetivos" };

type Tile = { n: string; icon: string; href: string; title: string; value: ReactNode; line: string; hot?: string; progress?: number };

/** Casilla estilo mosaico de consola PS5 sobre fondo claro: limpia, táctil y con foco azul al pasar. */
function TileCard({ t }: { t: Tile }) {
  return (
    <Link
      href={t.href}
      className="game-tile group flex flex-col rounded-[24px] bg-white p-6 shadow-[0_10px_28px_-14px_rgba(15,23,42,.12)] ring-1 ring-black/[.07]"
    >
      <div className="flex h-8 items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-[12px] font-bold tabular-nums tracking-[.16em]" style={{ color: MUTE }}>
          <span className="text-[18px] leading-none" aria-hidden>{t.icon}</span>
          {t.n}
        </span>
        {t.hot && (
          <span className="rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[.06em]" style={{ background: BLUE_SOFT, color: BLUE }}>
            {t.hot}
          </span>
        )}
      </div>
      <p className="mt-4 text-[13px] font-semibold uppercase tracking-[.08em]" style={{ color: INK2 }}>
        {t.title}
      </p>
      <p className="mt-1.5 text-[34px] font-semibold leading-none tracking-[-0.04em] tabular-nums" style={{ color: INK }}>
        {t.value}
      </p>
      {t.progress !== undefined && (
        <div className="mt-4">
          <Progress value={t.progress} />
        </div>
      )}
      <p className="mt-4 flex-1 text-[14px] leading-snug" style={{ color: MUTE }}>
        {t.line}
      </p>
      <span className="mt-5 inline-flex items-center gap-1 text-[14px] font-semibold transition group-hover:translate-x-1" style={{ color: BLUE }}>
        Abrir <span aria-hidden>→</span>
      </span>
    </Link>
  );
}

/** Objetivos: el resumen. Qué toca ahora y una casilla por cada apartado, cada una con su página. */
export default async function ObjetivosPage() {
  const o = await objetivosOf();
  const tiles: Tile[] = [
    {
      n: "01",
      icon: "🧭",
      href: "/juego/objetivos/pasos",
      title: "Primeros pasos",
      value: `${o.doneCount}/${o.goals.length}`,
      progress: (o.doneCount / o.goals.length) * 100,
      line: o.admin ? "Como administrador lo tienes todo abierto." : o.current ? `Ahora: ${o.current.goal}` : "Todos hechos. Tienes el juego entero abierto.",
      hot: o.current?.state === "reclamar" ? "Premio listo" : undefined,
    },
    {
      n: "02",
      icon: "🎯",
      href: "/juego/objetivos/misiones",
      title: "Misiones de hoy",
      value: `${o.missionsDone}/${o.daily.quests.length}`,
      progress: (o.missionsDone / Math.max(1, o.daily.quests.length)) * 100,
      line: o.daily.claimedXp !== null ? "Cofre sorpresa abierto. Mañana hay misiones nuevas." : o.daily.complete ? "Hechas. Abre el cofre sorpresa." : "Termínalas y se abre el cofre sorpresa del día.",
      hot: o.daily.complete && o.daily.claimedXp === null ? "Cofre listo" : undefined,
    },
    {
      n: "03",
      icon: "🎁",
      href: "/juego/objetivos/cofre",
      title: "Cofre gratis",
      value: !o.shopOpen ? "Cerrado" : o.chest ? <ChestCountdown readyAt={o.chest} serverNow={serverTime()} /> : "Listo",
      line: !o.shopOpen ? `Se abre con el paso ${o.shopStep} de los Primeros pasos.` : o.chest ? "Falta para el siguiente." : "Ábrelo: monedas, un sobre o un personaje.",
      hot: o.chestReady ? "Ábrelo" : undefined,
    },
    {
      n: "04",
      icon: "🥚",
      href: "/juego/objetivos/racha",
      title: "Racha y huevo",
      value: `${o.streak.current} ${o.streak.current === 1 ? "día" : "días"}`,
      line: o.canRescue ? "Ayer no entraste: puedes rescatarla." : `Tu mejor racha: ${o.streak.best} ${o.streak.best === 1 ? "día" : "días"}.`,
      hot: o.canRescue ? "Rescátala" : undefined,
    },
    {
      n: "05",
      icon: "🏅",
      href: "/juego/objetivos/logros",
      title: "Logros",
      value: `${o.earned.size}/${o.achievementsTotal}`,
      progress: (o.earned.size / o.achievementsTotal) * 100,
      line: "Medallas por aprender, coleccionar, la racha y la comunidad.",
    },
    {
      n: "06",
      icon: "🛂",
      href: "/juego/pasaporte",
      title: "Pasaporte",
      value: o.rank.label,
      progress: o.rank.pct,
      line: o.rank.top ? "Has llegado al nivel más alto." : `Te faltan ${o.rank.left} Paúntos para el siguiente nivel.`,
    },
    {
      n: "07",
      icon: "🧩",
      href: "/juego/retos",
      title: "Puzles",
      value: "Repes",
      line: "Entrega cartas repetidas de tus personajes y cámbialas por monedas o sobres.",
    },
  ];

  return (
    <ObjPage title="Tus objetivos" text="Todo lo que puedes conseguir en la escuela, ordenado. Empieza por lo que toca ahora y entra en cada apartado.">
      <Card className="flex flex-wrap items-center justify-between gap-6 p-7 sm:p-9" tone="linear-gradient(135deg, rgba(10,132,255,.10) 0%, #ffffff 70%)">
        <div className="min-w-[240px] max-w-[620px] flex-1">
          <p className="text-[12px] font-bold uppercase tracking-[.22em]" style={{ color: BLUE }}>
            Siguiente jugada
          </p>
          <p className="mt-2 text-[26px] font-semibold leading-tight tracking-[-0.025em] sm:text-[30px]" style={{ color: INK }}>
            {o.next.text}
          </p>
        </div>
        <Link href={o.next.href} className="ps-sel rounded-full bg-[#111827] px-7 py-3.5 text-[15px] font-semibold text-white">
          {o.next.go}
        </Link>
      </Card>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t) => (
          <TileCard key={t.n} t={t} />
        ))}
      </div>

      <p className="mt-10 text-center text-[14px]" style={{ color: MUTE }}>
        ¿Dudas con las reglas?{" "}
        <Link href="/juego/como" className="font-semibold underline underline-offset-4" style={{ color: INK }}>
          Cómo se juega
        </Link>
      </p>
    </ObjPage>
  );
}
