import Link from "next/link";
import type { ReactNode } from "react";
import Bola, { type BolaName } from "@/components/ui/Bola";
import { EmojiIcon } from "@/components/ui/EmojiText";
import { timeAgo } from "@/lib/community/social";
import { countryName } from "@/lib/game/vm";
import { TEAMS, type TeamId } from "@/lib/game/vm-rules";
import { flag } from "@/lib/game/world-rules";

type News = { kind: string; country: string; team: TeamId; from_team: TeamId | null; at: string; user_name: string | null };
type Notice = { emoji: string; title: string; href: string | null; created_at: string };
type Waiting = { id: string; country: string; hours: number };
type Recent = { id: string; status: string; won: boolean | null; country: string; countryName: string; at: string };
type Weak = { id: string; name: string; defense: number };

export type NewsProps = {
  vista: Weak[];
  notices: Notice[];
  news: News[];
  waiting: Waiting[];
  recent: Recent[];
  duo: ReactNode;
};

const ago = (at: string) => timeAgo(at);

/** El texto de cada noticia del mundo (el equipo con su color y su nombre). */
function newsText(n: News): ReactNode {
  if (n.kind === "leyenda") return <>{n.user_name ?? "Alguien"} ha sacado un Oro</>;
  if (n.kind === "defensa") return <>{n.user_name ?? "Alguien"} ha defendido {countryName(n.country)}</>;
  if (!TEAMS[n.team]) return countryName(n.country);
  if (n.kind === "robo")
    return (
      <>
        <TeamName team={n.team} /> roba {countryName(n.country)}
        {n.from_team && TEAMS[n.from_team] ? (
          <>
            {" "}
            al <TeamName team={n.from_team} />
          </>
        ) : null}
      </>
    );
  return (
    <>
      <TeamName team={n.team} /> conquista {countryName(n.country)}
    </>
  );
}

const KIND_ICON: Record<string, BolaName> = { leyenda: "o-sobre-oro", defensa: "o-escudo", robo: "o-ataque", conquista: "b-mapa" };

/** Equipo con su color Y su nombre (Pau es daltónico: el color solo no basta). */
function TeamName({ team }: { team: TeamId }) {
  return (
    <span className="mr-0.5 inline-flex items-baseline gap-1 font-semibold">
      <span aria-hidden className="inline-block h-2.5 w-2.5 translate-y-[1px] rounded-full ring-2 ring-white/30" style={{ background: TEAMS[team].color }} />
      {TEAMS[team].name}
    </span>
  );
}

/** «Lo último»: lo tuyo, lo del mundo y la racha a dos. */
export default function VmNews(p: NewsProps) {
  return <NewsA {...p} />;
}

function Empty() {
  return (
    <div className="flex flex-col items-center px-4 py-8 text-center">
      <Bola name="b-mapa" size={96} />
      <p className="mt-3 text-[18px] font-semibold">Aún no ha pasado nada</p>
      <p className="mt-1 text-[15px] text-white/60">¡Sé el primero en conquistar un país!</p>
    </div>
  );
}

const label = "text-[12px] font-bold uppercase tracking-[.16em] text-white/50";

/** Los enemigos más débiles: tarjetitas que se deslizan de lado. */
function Weakest({ vista }: { vista: Weak[] }) {
  if (!vista.length) return null;
  return (
    <section>
      <p className={label}>Los enemigos más débiles</p>
      <div className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1">
        {vista.map((v) => (
          <div key={v.id} className="w-[132px] shrink-0 rounded-[18px] bg-white/[.07] p-3 ring-1 ring-white/10">
            <span className="text-[30px] leading-none">{flag(v.id)}</span>
            <p className="mt-1.5 truncate text-[15px] font-semibold">{v.name}</p>
            <p className="text-[13px] text-white/60">Cae con {v.defense === 1 ? "1 victoria" : `${v.defense} victorias`}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

// Por secciones (propuesta A, elegida por Pau): «Para ti» y «En el mundo», cada cosa con su icono

function Row({ icon, title, sub, href, strong = false, cta }: { icon: ReactNode; title: ReactNode; sub: ReactNode; href?: string | null; strong?: boolean; cta?: string }) {
  const inner = (
    <>
      <span className={`relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${strong ? "bg-[#eef1f8]" : "bg-white/[.08]"}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold leading-snug">{title}</span>
        <span className={`block text-[13.5px] ${strong ? "text-[#5b6070]" : "text-white/55"}`}>{sub}</span>
      </span>
      {cta && (
        <span className="shrink-0 rounded-full px-3.5 py-2 text-[14px] font-bold text-white" style={{ background: "#2f7bff" }}>
          {cta}
        </span>
      )}
      {!cta && href && <span aria-hidden className={`shrink-0 text-[20px] ${strong ? "text-[#5b6070]" : "text-white/35"}`}>›</span>}
    </>
  );
  const cls = `flex items-center gap-3 rounded-[20px] p-2.5 pr-3 ${strong ? "text-[#14161f]" : "bg-white/[.05] ring-1 ring-white/10"}`;
  const style = strong ? { background: "#fff" } : undefined;
  return href ? (
    <Link href={href} className={`${cls} transition hover:opacity-90`} style={style}>
      {inner}
    </Link>
  ) : (
    <div className={cls} style={style}>
      {inner}
    </div>
  );
}

function NewsA({ vista, notices, news, waiting, recent, duo }: NewsProps) {
  const done = recent.filter((r) => r.status === "terminado").slice(0, 3);
  const mine = notices.length + waiting.length + done.length;
  if (!mine && !news.length && !vista.length) return <div className="space-y-6"><Empty />{duo}</div>;
  return (
    <div className="space-y-6">
      {mine > 0 && (
        <section className="space-y-2">
          <p className={label}>Para ti</p>
          {waiting.map((w) => (
            <Row
              key={w.id}
              strong
              href={`/juego/ataque/${w.id}`}
              icon={<span className="text-[28px] leading-none">{flag(w.country)}</span>}
              title={`Tu reto en ${countryName(w.country)}`}
              sub={w.hours === 1 ? "Queda 1 hora para que defiendan" : `Quedan ${w.hours} horas para que defiendan`}
              cta="Ver"
            />
          ))}
          {notices.map((n, i) => (
            <Row key={`n${i}`} href={n.href} icon={<EmojiIcon emoji={n.emoji} size={40} fallback="juego" />} title={n.title} sub={ago(n.created_at)} />
          ))}
          {done.map((r) => (
            <Row
              key={r.id}
              href={`/juego/ataque/${r.id}`}
              icon={
                <>
                  <span className="text-[26px] leading-none">{flag(r.country)}</span>
                  <Bola name={r.won ? "o-trofeo" : "o-escudo"} size={24} className="absolute -bottom-1.5 -right-1.5" />
                </>
              }
              title={r.won ? `Ganaste en ${r.countryName}` : `Perdiste en ${r.countryName}`}
              sub={ago(r.at)}
            />
          ))}
        </section>
      )}
      <Weakest vista={vista} />
      {news.length > 0 && (
        <section className="space-y-2">
          <p className={label}>En el mundo</p>
          {news.map((n, i) => (
            <Row
              key={i}
              icon={
                <>
                  <span className="text-[26px] leading-none">{n.kind === "leyenda" ? <Bola name="o-sobre-oro" size={38} /> : flag(n.country)}</span>
                  {n.kind !== "leyenda" && <Bola name={KIND_ICON[n.kind] ?? "b-mapa"} size={24} className="absolute -bottom-1.5 -right-1.5" />}
                </>
              }
              title={newsText(n)}
              sub={
                <>
                  {n.kind === "conquista" ? "Conquista" : n.kind === "robo" ? "Robo" : n.kind === "defensa" ? "Defensa" : "Sobre de Oro"} · {ago(n.at)}
                </>
              }
            />
          ))}
        </section>
      )}
      {duo}
    </div>
  );
}
