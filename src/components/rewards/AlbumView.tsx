"use client";

import Link from "next/link";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { awardCard, vmClaimAlbum } from "@/lib/core/client-actions";
import Coin from "@/components/rewards/coins/Coin";
import { albumCoins } from "@/lib/game/vm-rules";
import { fireworks, haptic, rain, sounds } from "@/lib/core/fx";
import AlbumLogo from "@/components/rewards/AlbumLogo";
import Cromo from "@/components/rewards/Cromo";
import Modal, { btnPrimary, inputCls } from "@/components/ui/Modal";
import ShareButtons from "@/components/ui/ShareButtons";
import { VerMas } from "@/components/game/Movil";
import PsSounds from "@/components/game/PsSounds";
import AlbumCrew from "@/components/rewards/AlbumCrew";

export type AlbumItem = {
  id: string;
  course_id: string | null;
  course_title: string | null;
  name: string;
  description: string;
  ability: string;
  image: string | null;
  focus: number;
  rarity: string;
  number: number;
  unlocked_id: string | null;
  unlocked_date: string | null;
  earned?: boolean; // curso acabado (su certificado); se puede tener el personaje sin acabarlo (comprado)
  level: number | null;
  copies: number | null;
  total: number;
  done: number;
};

type Filter = "todos" | "tengo" | "faltan";
type AlbumCoins = { cards: number; perDay: number; iman: number; days: number; coins: number };

const RANK: Record<string, number> = { oro: 3, plata: 2, comun: 1 };

export default function AlbumView({
  cards,
  ownerName,
  isMe,
  isAdmin,
  baseUrl,
  balance = 0,
  coins = null,
}: {
  cards: AlbumItem[];
  ownerName: string;
  isMe: boolean;
  isAdmin: boolean;
  baseUrl: string;
  balance?: number;
  /** Lo que da tu álbum al día y lo que hay para recoger (solo en tu álbum). */
  coins?: AlbumCoins | null;
}) {
  const router = useRouter();
  const [claiming, startClaim] = useTransition();
  const [claimMsg, setClaimMsg] = useState<string | null>(null);
  const [justClaimed, setJustClaimed] = useState<number | null>(null);
  function claim() {
    setClaimMsg(null);
    startClaim(async () => {
      try {
        const r = await vmClaimAlbum();
        sounds.coins();
        haptic([15, 45, 25]);
        rain(["coin", "coin"], 36, 2200);
        fireworks(3);
        setJustClaimed(r.coins);
        setClaimMsg(`¡Has recogido +${r.coins} monedas!`);
        router.refresh();
      } catch (e) {
        setClaimMsg((e as Error).message);
      }
    });
  }
  const [filter, setFilter] = useState<Filter>("todos");
  const [open, setOpen] = useState<AlbumItem | null>(null);
  const owned = cards.filter((c) => c.unlocked_id);
  const pct = cards.length ? Math.round((owned.length / cards.length) * 100) : 0;
  const shown = cards.filter((c) =>
    filter === "tengo" ? c.unlocked_id : filter === "faltan" ? !c.unlocked_id : true,
  );
  // El cromo destacado arriba: al principio, tu mejor cromo (o el que tienes más cerca de conseguir)
  const best = useMemo(() => {
    const mine = cards.filter((c) => c.unlocked_id).sort((a, b) => (RANK[b.rarity] ?? 0) - (RANK[a.rarity] ?? 0))[0];
    const near = cards.filter((c) => !c.unlocked_id && c.total > 0).sort((a, b) => b.done / b.total - a.done / a.total)[0];
    return mine ?? near ?? cards[0];
  }, [cards]);
  const [focusId, setFocusId] = useState<string | null>(null);
  const focus = cards.find((c) => c.id === focusId) ?? best;

  function hover(c: AlbumItem) {
    if (c.id === focus?.id) return;
    setFocusId(c.id);
    sounds.pop();
  }

  return (
    <div className="game-light max-sm:flex max-sm:flex-col">
      <PsSounds />
      {focus && <Showcase card={focus} isMe={isMe} ownerName={ownerName} onOpen={() => setOpen(focus)} />}

      {/* Cabecera: progreso y filtros */}
      <section className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-5 max-sm:mt-0 max-sm:gap-y-2 max-sm:-order-2">
        <div className="max-sm:hidden"><Ring pct={pct} have={owned.length} total={cards.length} /></div>
        <div className="min-w-0 flex-1 max-sm:basis-full">
          <div className="flex items-center gap-2 max-sm:hidden">
            <AlbumLogo size={26} />
            <span className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#0071e3]">Cromos</span>
          </div>
          <h1 className="max-sm:mt-0 max-sm:!text-[28px] mt-1 text-[34px] font-bold leading-tight tracking-[-0.03em] sm:text-[40px]">{isMe ? "Mi álbum" : `Álbum de ${ownerName}`}</h1>
          <p className="text-[17px] text-ink-2 sm:hidden">
            {isMe ? "Tienes" : "Tiene"} {owned.length} de {cards.length} cromos
          </p>
          <div className="mt-3 flex flex-wrap gap-2 max-sm:hidden">
            {[
              { n: owned.length, label: owned.length === 1 ? "cromo" : "cromos", color: "#1d1d1f" },
            ].map((x) => (
              <span key={x.label} className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[13px] ring-1 ring-line">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: x.color, boxShadow: `0 0 10px ${x.color}` }}
                />
                <b className="tabular-nums" style={{ color: x.color }}>
                  {x.n}
                </b>
                <span className="text-ink-2">{x.label}</span>
              </span>
            ))}
          </div>
        </div>
        {isAdmin && (
          <Link href="/album/gestionar" className="max-sm:flex max-sm:min-h-12 max-sm:items-center rounded-full bg-ink/[.06] px-4 py-2 text-[14px] font-medium hover:bg-ink/10">
            ⚙️ Cromos especiales
          </Link>
        )}
      </section>

      {/* Los personajes de tus cromos trabajan y dan las monedas del álbum */}
      <AlbumCrew
        workers={cards.map((c) => ({ id: c.id, name: c.name, image: c.image, focus: c.focus, holo: false, owned: !!c.unlocked_id }))}
        isMe={isMe}
        ownerName={ownerName}
        coins={coins}
        claiming={claiming}
        claimMsg={claimMsg}
        justClaimed={justClaimed}
        onClaim={claim}
      />

      {/* Pestañas, como en la biblioteca de la consola */}
      <nav className="mt-7 flex gap-6 overflow-x-auto border-b border-line [scrollbar-width:none] max-sm:mt-5 max-sm:grid max-sm:grid-cols-3 max-sm:gap-1 max-sm:rounded-full max-sm:border-0 max-sm:bg-ink/[.06] max-sm:p-1">
        {(
          [
            ["todos", "Todos", cards.length],
            ["tengo", "Conseguidos", owned.length],
            ["faltan", "Por conseguir", cards.length - owned.length],
          ] as [Filter, string, number][]
        ).map(([f, label, n]) => (
          <button
            key={f}
            onClick={() => (setFilter(f), sounds.pop())}
            className={`relative shrink-0 pb-3 text-[16px] font-semibold transition max-sm:min-h-12 max-sm:rounded-full max-sm:pb-0 max-sm:!text-[17px] ${filter === f ? "text-ink max-sm:bg-white max-sm:shadow-sm" : "text-mute hover:text-ink"}`}
          >
            <span className="sm:hidden">{f === "todos" ? "Todos" : f === "tengo" ? "Los tengo" : "Me faltan"}</span>
            <span className="max-sm:hidden">{label}</span> <span className="text-[13px] text-mute max-sm:hidden">{n}</span>
            {filter === f && <span className="max-sm:hidden absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-ink" />}
          </button>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className="mt-8 rounded-[22px] bg-white p-10 text-center text-mute ring-1 ring-line">
          No hay cromos aquí.
        </p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-7 max-sm:mt-4 max-sm:gap-x-3 max-sm:gap-y-4 sm:grid-cols-3 lg:grid-cols-5">
          {/* En el móvil, los 6 primeros; el resto, detrás del botón */}
          <Corta key={filter} list={shown} label={`Ver los ${shown.length} cromos`} item={(c) => (
            <button
              key={c.id}
              onClick={() => setOpen(c)}
              onMouseEnter={() => hover(c)}
              onFocus={() => hover(c)}
              data-on={c.id === focus?.id}
              className="game-tile rounded-[18px] text-left"
            >
              <Cromo
                size="sm"
                locked={!c.unlocked_id}
                card={{ ...c, level: c.level ?? undefined, subtitle: c.unlocked_id ? (c.course_title ?? "Cromo especial") : c.course_title }}
              />
              {!c.unlocked_id && c.course_id && c.total > 0 && (
                <div className="mx-1 mt-2 h-1.5 overflow-hidden rounded-full bg-ink/[.06]">
                  <div className="h-full rounded-full bg-[#5eb0ff]" style={{ width: `${(c.done / c.total) * 100}%` }} />
                </div>
              )}
            </button>
          )} />
        </div>
      )}

      {open && <CardModal card={open} isMe={isMe} isAdmin={isAdmin} balance={balance} ownerName={ownerName} baseUrl={baseUrl} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** Los 6 primeros a la vista y el resto, en el móvil, detrás de un botón. */
function Corta({ list, label, item }: { list: AlbumItem[]; label: string; item: (c: AlbumItem) => ReactNode }) {
  return (
    <>
      {list.slice(0, 6).map(item)}
      {list.length > 6 && <VerMas label={label}>{list.slice(6).map(item)}</VerMas>}
    </>
  );
}

/** El cromo destacado, a lo grande, como la portada del juego elegido en la consola. */
function Showcase({ card, isMe, ownerName, onOpen }: { card: AlbumItem; isMe: boolean; ownerName: string; onOpen: () => void }) {
  const got = !!card.unlocked_id;
  const color = "#0a84ff";
  return (
    <section className="relative min-h-[420px] overflow-hidden rounded-[32px] ring-1 ring-line max-sm:-order-1 max-sm:mt-4 max-sm:min-h-0 max-sm:rounded-[24px]">
      {/* La imagen del cromo, enorme y desenfocada de fondo */}
      {card.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={card.id}
          src={card.image}
          alt=""
          className="album-bg absolute inset-0 h-full w-full scale-110 object-cover"
          style={{ objectPosition: `50% ${card.focus}%`, filter: got ? "blur(28px) saturate(1.3)" : "blur(40px) grayscale(.6) brightness(1.15)" }}
        />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,.96)_0%,rgba(255,255,255,.82)_45%,rgba(255,255,255,.35)_100%)]" />
      <div className="relative flex min-h-[420px] flex-col-reverse items-center gap-8 p-8 max-sm:min-h-0 max-sm:flex-row-reverse max-sm:items-start max-sm:gap-4 max-sm:p-4 max-sm:pb-[88px] sm:p-12 md:flex-row">
        <div key={card.id} className="cr-rise min-w-0 flex-1 max-sm:!animate-none">
          <p className="text-[13px] font-semibold uppercase tracking-[.22em] max-sm:hidden" style={{ color }}>
            📗 Cromo del álbum
            {card.number ? ` · Nº ${String(card.number).padStart(2, "0")}` : ""}
          </p>
          <h2 className="max-sm:mt-0 max-sm:!text-[21px] max-sm:!leading-tight mt-3 text-[40px] font-bold leading-[1.02] tracking-[-0.035em] sm:text-[54px]">{got ? card.name : <><span className="max-sm:hidden">Cromo por descubrir</span><span className="sm:hidden">Tu próximo cromo</span></>}</h2>
          <p className="mt-2 text-[17px] text-ink-2 max-sm:mt-0.5 max-sm:leading-snug">{card.course_title ?? "Cromo especial"}</p>
          {card.course_id && (
            <p className="mt-4 flex items-center gap-1.5 text-[16px] text-ink max-sm:hidden">
              {got ? "Te da" : "Da"} <Coin size={16} /> {albumCoins(card.total)} {albumCoins(card.total) === 1 ? "moneda" : "monedas"} al día
            </p>
          )}

          {got ? (
            <p className="mt-4 text-[15px] text-mute max-sm:mt-1.5">
              {isMe ? "Lo conseguiste" : `${ownerName} lo consiguió`} el {card.unlocked_date}
            </p>
          ) : card.course_id && card.total > 0 ? (
            <div className="mt-5 max-w-[420px] max-sm:mt-2.5">
              <div className="flex justify-between text-[14px] text-ink-2">
                <span className="max-sm:hidden">{isMe ? "Tu progreso en el curso" : "Progreso"}</span>
                <b className="text-ink">
                  {card.done} <span className="max-sm:hidden">/</span><span className="sm:hidden">de</span> {card.total} lecciones
                </b>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/[.06]">
                <div className="h-full rounded-full bg-[linear-gradient(90deg,#5eb0ff,#c4a6ff)]" style={{ width: `${(card.done / card.total) * 100}%` }} />
              </div>
            </div>
          ) : (
            <p className="mt-4 text-[15px] text-mute">Se consigue con los retos especiales de la comunidad.</p>
          )}

          <div className="mt-7 flex flex-wrap gap-3 max-sm:absolute max-sm:inset-x-4 max-sm:bottom-4 max-sm:mt-0">
            <button onClick={onOpen} className={`rounded-full bg-ink text-white px-7 py-3 text-[16px] font-semibold transition hover:scale-[1.03] max-sm:min-h-14 max-sm:w-full ${!got && card.course_id && isMe ? "max-sm:hidden" : ""}`}>
              {got ? "Ver cromo" : "Ver detalles"} ›
            </button>
            {!got && card.course_id && isMe && (
              <Link href={`/classroom/${card.course_id}`} className="rounded-full bg-ink/[.06] px-6 py-3 text-[16px] font-semibold hover:bg-ink/10 max-sm:flex max-sm:min-h-14 max-sm:w-full max-sm:items-center max-sm:justify-center max-sm:bg-ink max-sm:text-white">
                Ir al curso
              </Link>
            )}
          </div>
        </div>

        <button key={`c${card.id}`} onClick={onOpen} className="max-sm:w-[104px] album-float w-[230px] shrink-0 sm:w-[260px]" aria-label="Ver cromo">
          <div className="rounded-[22px]" style={{ boxShadow: `0 40px 90px -20px ${got ? color : "rgba(0,0,0,.25)"}` }}>
            <Cromo size="md" locked={!got} card={{ ...card, level: card.level ?? undefined, subtitle: got ? (card.course_title ?? "Cromo especial") : card.course_title }} />
          </div>
        </button>
      </div>
    </section>
  );
}

function CardModal({
  card,
  isMe,
  isAdmin,
  ownerName,
  baseUrl,
  onClose,
}: {
  card: AlbumItem;
  isMe: boolean;
  isAdmin: boolean;
  balance: number;
  ownerName: string;
  baseUrl: string;
  onClose: () => void;
}) {
  const unlocked = !!card.unlocked_id;
  const shareUrl = `${baseUrl}/cromo/${card.unlocked_id}`;
  return (
    <Modal
      title={unlocked ? card.name : "Cromo por descubrir"}
      onClose={onClose}
      wide
    >
      <div className="grid gap-6 max-sm:gap-4 sm:grid-cols-[minmax(0,280px)_1fr]">
        <div className="mx-auto w-full max-w-[280px] max-sm:max-w-[140px]">
          <Cromo
            size="lg"
            locked={!unlocked}
            card={{
              ...card,
              level: card.level ?? 1,
              subtitle: unlocked
                ? (card.course_title ?? "Cromo especial")
                : null,
            }}
          />
        </div>
        <div className="flex flex-col gap-4 max-sm:gap-3">
          <div>
            <span className="inline-block rounded-full bg-page px-3 py-1 text-sm font-bold ring-1 ring-line max-sm:hidden">
              📗 Cromo del álbum
            </span>
            <p className="mt-3 text-ink-2 max-sm:mt-0">
              {card.course_title ? (
                <>
                  Cromo del curso <b>{card.course_title}</b>.
                </>
              ) : (
                card.description ||
                "Cromo especial: se consigue superando retos de la comunidad."
              )}
            </p>
          </div>


          {card.course_id && <AbilityBox card={card} isMe={isMe} />}

          {unlocked ? (
            <>
              <p className="text-sm text-mute">
                {isMe ? "Lo conseguiste" : `${ownerName} lo consiguió`} el{" "}
                {card.unlocked_date}.
              </p>
              {isMe && (
                <>
                  <div>
                    <p className="mb-2 text-sm font-bold">Compártelo</p>
                    <ShareButtons
                      url={shareUrl}
                      text={`¡He conseguido el cromo «${card.name}» en IA para Vivir Mejor! 🎴`}
                    />
                  </div>
                  {card.course_id && !card.earned && card.total > 0 && (
                    <div className="rounded-xl bg-page p-4">
                      <p className="font-medium">Acaba el curso para conseguir tu certificado: llevas {card.done} de {card.total} lecciones.</p>
                      <Link href={`/classroom/${card.course_id}`} className="max-sm:flex max-sm:min-h-14 max-sm:items-center max-sm:justify-center max-sm:rounded-full max-sm:bg-ink max-sm:text-white max-sm:no-underline mt-3 inline-block font-medium underline">
                        Ir al curso →
                      </Link>
                    </div>
                  )}
                  {card.course_id && card.earned && (
                    <Link
                      href={`/certificado/${card.unlocked_id}`}
                      className={`${btnPrimary} text-center max-sm:flex max-sm:min-h-14 max-sm:items-center max-sm:justify-center`}
                    >
                      🎓 Ver mi certificado
                    </Link>
                  )}
                </>
              )}
            </>
          ) : card.course_id ? (
            <div className="rounded-xl bg-page p-4">
              <p className="font-medium">
                {card.total > 0
                  ? <>Llevas {card.done} de {card.total} lecciones.<span className="max-sm:hidden"> ¡Termina el curso para desbloquearlo!</span></>
                  : "Este curso todavía no tiene lecciones."}
              </p>
              {card.total > 0 && (
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full bg-brand"
                    style={{ width: `${(card.done / card.total) * 100}%` }}
                  />
                </div>
              )}
              <Link
                href={`/classroom/${card.course_id}`}
                className="max-sm:flex max-sm:min-h-14 max-sm:items-center max-sm:justify-center max-sm:rounded-full max-sm:bg-ink max-sm:text-white max-sm:no-underline mt-4 inline-block font-medium underline"
              >
                Ir al curso →
              </Link>
            </div>
          ) : (
            <p className="rounded-xl bg-page p-4 text-ink-2">
              Este cromo se entrega por retos especiales. ¡Atento a la
              comunidad!
            </p>
          )}

          {isAdmin && <AwardForm cardId={card.id} />}
        </div>
      </div>
    </Modal>
  );
}

/** Lo que da en monedas cada día (5.1). */
function AbilityBox({ card }: { card: AlbumItem; isMe: boolean }) {
  const base = albumCoins(card.total);
  return (
    <div className="rounded-xl border border-dashed border-[#e2b54a] bg-[#fffbeb] p-4 max-sm:border-0 max-sm:bg-transparent max-sm:p-0">
      <p className="text-[13px] font-bold uppercase tracking-wider text-[#b8740b] max-sm:normal-case max-sm:tracking-normal">🪙 Da {base} {base === 1 ? "moneda" : "monedas"} al día</p>
      {!card.unlocked_id && <p className="mt-1 text-[15px] text-ink-2 max-sm:hidden">Termina todas las lecciones del curso (las que tienen test, aprobándolo) y es tuyo.</p>}
    </div>
  );
}

function AwardForm({ cardId }: { cardId: string }) {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="mt-2 border-t border-line pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          try {
            setMsg(await awardCard(cardId, email));
            setEmail("");
          } catch (err) {
            setMsg((err as Error).message);
          }
        });
      }}
    >
      <p className="mb-2 text-sm font-bold">
        Entregar este cromo a un miembro (admin)
      </p>
      <div className="flex gap-2">
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          required
          placeholder="email del miembro"
          className={inputCls}
        />
        <button
          disabled={pending}
          className="shrink-0 rounded-lg bg-ink px-4 text-sm font-medium text-white disabled:opacity-60"
        >
          Entregar
        </button>
      </div>
      {msg && <p className="mt-2 text-sm text-ink-2">{msg}</p>}
    </form>
  );
}

/** Anillo de progreso del álbum. */
function Ring({ pct, have, total }: { pct: number; have: number; total: number }) {
  const r = 52;
  const len = 2 * Math.PI * r;
  return (
    <div className="relative h-[132px] w-[132px] shrink-0">
      <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
        <defs>
          <linearGradient id="album-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7b5cff" />
            <stop offset=".55" stopColor="#ff7ad9" />
            <stop offset="1" stopColor="#ffcd2e" />
          </linearGradient>
        </defs>
        <circle cx="66" cy="66" r={r} fill="none" stroke="rgba(0,0,0,.08)" strokeWidth="10" />
        <circle
          cx="66"
          cy="66"
          r={r}
          fill="none"
          stroke="url(#album-ring)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={len}
          strokeDashoffset={len * (1 - Math.max(pct, 1.5) / 100)}
          style={{ filter: "drop-shadow(0 0 6px rgba(255,122,217,.7))", transition: "stroke-dashoffset 1s ease" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-[30px] font-extrabold leading-none tabular-nums">
            {have}
            <span className="text-[16px] font-bold text-mute">/{total}</span>
          </div>
          <div className="mt-1 text-[11px] font-bold uppercase tracking-[.14em] text-mute">cromos</div>
        </div>
      </div>
    </div>
  );
}
