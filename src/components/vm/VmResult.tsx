import Link from "next/link";
import { flag } from "@/lib/game/world-rules";
import { QUESTIONS, TEAMS, WIN_FREE_NEW } from "@/lib/game/vm-rules";
import type { AttackSummary } from "@/lib/game/vm";

/** Cómo ha ido una partida: lo que sacó cada uno y lo que ha pasado en el mapa. */
export default function VmResult({ s, viewer, now }: { s: AttackSummary; viewer: "a" | "d" | "otro"; now: number }) {
  const waiting = s.status === "esperando";
  const iWon = viewer === "d" ? s.won === false : s.won === true;
  const title = waiting
    ? "Reto enviado"
    : s.kind === "guiado"
      ? "¡Tu primer ataque!"
      : viewer === "otro"
        ? s.won
          ? `Ganó ${s.attacker ?? "el atacante"}`
          : "Defendido"
        : iWon
          ? "¡Has ganado!"
          : "Esta vez no";
  const hours = s.deadline ? Math.max(0, Math.round((Date.parse(s.deadline.replace(" ", "T") + "Z") - now) / 36e5)) : 0;
  return (
    <div className="cr-rise mx-auto max-w-[620px] py-12 text-center max-sm:py-4">
      <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45 max-sm:!text-[16px] max-sm:normal-case max-sm:tracking-normal max-sm:text-white/60">
        {flag(s.country)} {s.countryName}
      </p>
      <h1 className="max-sm:mt-1 max-sm:!text-[28px] max-sm:!font-medium mt-3 text-[48px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[60px]">{title}</h1>
      <div className="mx-auto mt-8 flex max-w-[420px] justify-center gap-10 max-sm:mt-4 max-sm:gap-5">
        <div>
          <p className="text-[40px] font-light tabular-nums">{s.score ?? "–"}</p>
          <p className="text-[14px] text-white/50 max-sm:text-white/75">
            {s.kind === "reto" ? (s.attacker ?? "Atacante") : "Tus puntos"} · {s.hits ?? 0}/{s.total} aciertos
          </p>
        </div>
        {s.kind === "reto" && (s.defScore !== null || waiting) && (
          <div>
            <p className="text-[40px] font-light tabular-nums">{s.defScore ?? "…"}</p>
            <p className="text-[14px] text-white/50 max-sm:text-white/75">
              {s.defender ?? "Defensor"}
              {s.defScore !== null ? ` · ${s.defHits ?? 0}/${s.total} aciertos` : ""}
            </p>
          </div>
        )}
      </div>
      <p className="mx-auto mt-8 max-w-[440px] text-[17px] leading-relaxed text-white/70 max-sm:mt-4 max-sm:!text-[16px] max-sm:leading-snug max-sm:text-white/75">
        {waiting
          ? `${s.defender ?? "Alguien"} del equipo ${s.defenderTeam ? TEAMS[s.defenderTeam].name : ""} tiene ${hours} h para defender. Si no responde, ganas tú.`
          : s.effect ||
            (s.kind === "libre" && !s.won ? "Te han faltado aciertos para ganar en este país libre." : "")}
      </p>
      {/* Sin esto, con 0 aciertos parecía un fallo: «perdí y me lo dio igual» */}
      {s.kind === "guiado" && (
        <p className="mx-auto mt-3 max-w-[440px] text-[17px] leading-relaxed text-white/70 max-sm:!text-[16px] max-sm:leading-snug max-sm:text-white/75">
          Este ataque era de práctica: se gana siempre. En el próximo tendrás que acertar al menos {WIN_FREE_NEW} de {QUESTIONS}.
        </p>
      )}
      {!waiting && s.won !== null && viewer !== "otro" && (
        <p className="mt-2 text-[15px] text-white/45 max-sm:!text-[14px] max-sm:text-white/55">{iWon ? "Te llevas monedas (la primera victoria del día, más)." : "Te llevas monedas por participar."}</p>
      )}
      <Link
        href="/juego"
        className="max-sm:mt-6 max-sm:flex max-sm:min-h-[52px] max-sm:items-center max-sm:justify-center max-sm:!text-[17px] max-sm:!shadow-none mt-10 inline-block rounded-full vm-white px-10 py-4 text-[17px] font-semibold transition hover:scale-[1.03] hover:shadow-[0_0_40px_rgba(255,255,255,.35)]"
      >
        Volver al mapa
      </Link>
    </div>
  );
}
