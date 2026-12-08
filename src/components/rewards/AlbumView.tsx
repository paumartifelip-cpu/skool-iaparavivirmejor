"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { awardCard, vmClaimAlbum } from "@/lib/core/client-actions";
import Coin from "@/components/rewards/coins/Coin";
import { albumCoins } from "@/lib/game/vm-rules";
import { sounds } from "@/lib/core/fx";
import AlbumLogo from "@/components/rewards/AlbumLogo";
import Cromo, { RARITY } from "@/components/rewards/Cromo";
import Modal, { btnPrimary, inputCls } from "@/components/ui/Modal";
import ShareButtons from "@/components/ui/ShareButtons";
import GameBackdrop from "@/components/game/GameBackdrop";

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
  holo: boolean; // holográfico: terminó el curso y aprobó todos sus tests
  tests: number; // lecciones con test del curso
  tests_passed: number; // tests aprobados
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
const RARITY_COLOR: Record<string, string> = { oro: "#ffcd2e", plata: "#d7e0ea", comun: "#9fb3c8" };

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
  function claim() {
    setClaimMsg(null);
    startClaim(async () => {
      try {
        const r = await vmClaimAlbum();
        sounds.coins();
        setClaimMsg(`+${r.coins} monedas`);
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
  const holos = owned.filter((c) => c.holo).length;
  // El cromo destacado arriba: al principio, tu mejor cromo (o el que tienes más cerca de conseguir)
  const best = useMemo(() => {
    const mine = cards.filter((c) => c.unlocked_id).sort((a, b) => (RANK[b.rarity] ?? 0) + (b.holo ? 4 : 0) - ((RANK[a.rarity] ?? 0) + (a.holo ? 4 : 0)))[0];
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
    <GameBackdrop>
      {focus && <Showcase card={focus} isMe={isMe} ownerName={ownerName} onOpen={() => setOpen(focus)} />}

      {/* Cabecera: progreso y filtros */}
      <section className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-5">
        <Ring pct={pct} have={owned.length} total={cards.length} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <AlbumLogo size={26} />
            <span className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#5eb0ff]">Personajes</span>
          </div>
          <h1 className="mt-1 text-[34px] font-bold leading-tight tracking-[-0.03em] sm:text-[40px]">{isMe ? "Mi álbum" : `Álbum de ${ownerName}`}</h1>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { n: owned.length, label: owned.length === 1 ? "personaje" : "personajes", color: "#ffffff" },
              { n: holos, label: "dorados (curso aprobado entero: dan el doble)", color: "#ffd60a" },
            ].map((x) => (
              <span key={x.label} className="inline-flex items-center gap-2 rounded-full bg-white/[.07] px-3.5 py-1.5 text-[13px] ring-1 ring-white/10">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: x.color, boxShadow: `0 0 10px ${x.color}` }}
                />
                <b className="tabular-nums" style={{ color: x.color }}>
                  {x.n}
                </b>
                <span className="text-white/70">{x.label}</span>
              </span>
            ))}
          </div>
        </div>
        {coins && (
          <div className="flex flex-wrap items-center gap-3 rounded-[22px] bg-[#ffd60a]/10 px-5 py-4 ring-1 ring-[#ffd60a]/30">
            <span>
              <span className="flex items-center gap-1.5 text-[17px] font-semibold">
                Tu álbum da <Coin size={17} /> {coins.perDay} al día
              </span>
              <span className="block text-[13px] text-white/60">
                {claimMsg ?? (coins.cards ? "Se guardan 3 días: ven a recogerlas." : "Acaba un curso: cada personaje da monedas cada día.")}
              </span>
            </span>
            {coins.coins > 0 && (
              <button type="button" onClick={claim} disabled={claiming} className="flex items-center gap-1.5 rounded-full bg-[#ffd60a] px-5 py-2.5 text-[15px] font-semibold text-black disabled:opacity-50">
                Recoger <Coin size={15} /> {coins.coins}
              </button>
            )}
          </div>
        )}
        {isAdmin && (
          <Link href="/album/gestionar" className="rounded-full bg-white/10 px-4 py-2 text-[14px] font-medium hover:bg-white/20">
            ⚙️ Personajes especiales
          </Link>
        )}
      </section>

      {/* Pestañas, como en la biblioteca de la consola */}
      <nav className="mt-7 flex gap-6 overflow-x-auto border-b border-white/10 [scrollbar-width:none]">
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
            className={`relative shrink-0 pb-3 text-[16px] font-semibold transition ${filter === f ? "text-white" : "text-white/50 hover:text-white/80"}`}
          >
            {label} <span className="text-[13px] text-white/40">{n}</span>
            {filter === f && <span className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,.8)]" />}
          </button>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className="mt-8 rounded-[22px] bg-white/[.05] p-10 text-center text-white/60 ring-1 ring-white/10">
          No hay personajes aquí.
        </p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 lg:grid-cols-5">
          {shown.map((c) => (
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
                card={{ ...c, level: c.level ?? undefined, subtitle: c.unlocked_id ? (c.course_title ?? "Personaje especial") : c.course_title }}
              />
              {!c.unlocked_id && c.course_id && c.total > 0 && (
                <div className="mx-1 mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-[#5eb0ff]" style={{ width: `${(c.done / c.total) * 100}%` }} />
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {open && <CardModal card={open} isMe={isMe} isAdmin={isAdmin} balance={balance} ownerName={ownerName} baseUrl={baseUrl} onClose={() => setOpen(null)} />}
    </GameBackdrop>
  );
}

/** El cromo destacado, a lo grande, como la portada del juego elegido en la consola. */
function Showcase({ card, isMe, ownerName, onOpen }: { card: AlbumItem; isMe: boolean; ownerName: string; onOpen: () => void }) {
  const got = !!card.unlocked_id;
  const r = RARITY[card.rarity] ?? RARITY.comun;
  const color = RARITY_COLOR[card.rarity] ?? "#9fb3c8";
  return (
    <section className="relative min-h-[420px] overflow-hidden rounded-[32px] ring-1 ring-white/10">
      {/* La imagen del cromo, enorme y desenfocada de fondo */}
      {card.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={card.id}
          src={card.image}
          alt=""
          className="album-bg absolute inset-0 h-full w-full scale-110 object-cover"
          style={{ objectPosition: `50% ${card.focus}%`, filter: got ? "blur(28px) saturate(1.3)" : "blur(40px) grayscale(.6) brightness(.6)" }}
        />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,10,23,.95)_0%,rgba(7,10,23,.7)_45%,rgba(7,10,23,.25)_100%)]" />
      <div className="relative flex min-h-[420px] flex-col-reverse items-center gap-8 p-8 sm:p-12 md:flex-row">
        <div key={card.id} className="cr-rise min-w-0 flex-1">
          <p className="text-[13px] font-semibold uppercase tracking-[.22em]" style={{ color }}>
            {"✦".repeat(r.gems)} {r.label}
            {got && card.holo ? " · ✨ Oro" : ""}
            {card.number ? ` · Nº ${String(card.number).padStart(2, "0")}` : ""}
          </p>
          <h2 className="mt-3 text-[40px] font-bold leading-[1.02] tracking-[-0.035em] sm:text-[54px]">{got ? card.name : "Personaje por descubrir"}</h2>
          <p className="mt-2 text-[17px] text-white/70">{card.course_title ?? "Personaje especial"}</p>
          {card.course_id && (
            <p className="mt-4 flex items-center gap-1.5 text-[16px] text-white/85">
              {got ? "Te da" : "Da"} <Coin size={16} /> {albumCoins(card.total, got && card.holo)} {albumCoins(card.total, got && card.holo) === 1 ? "moneda" : "monedas"} al día
              {got && card.holo ? " (dorado: el doble)" : ""}
            </p>
          )}

          {got ? (
            <p className="mt-4 text-[15px] text-white/60">
              {isMe ? "Lo conseguiste" : `${ownerName} lo consiguió`} el {card.unlocked_date}
            </p>
          ) : card.course_id && card.total > 0 ? (
            <div className="mt-5 max-w-[420px]">
              <div className="flex justify-between text-[14px] text-white/70">
                <span>{isMe ? "Tu progreso en el curso" : "Progreso"}</span>
                <b className="text-white">
                  {card.done} / {card.total} lecciones
                </b>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-[linear-gradient(90deg,#5eb0ff,#c4a6ff)]" style={{ width: `${(card.done / card.total) * 100}%` }} />
              </div>
            </div>
          ) : (
            <p className="mt-4 text-[15px] text-white/60">Se consigue con los retos especiales de la comunidad.</p>
          )}

          <div className="mt-7 flex flex-wrap gap-3">
            <button onClick={onOpen} className="game-cta rounded-full px-7 py-3 text-[16px] font-semibold transition hover:scale-[1.03]">
              {got ? "Ver personaje" : "Ver detalles"} ›
            </button>
            {!got && card.course_id && isMe && (
              <Link href={`/classroom/${card.course_id}`} className="rounded-full bg-white/15 px-6 py-3 text-[16px] font-semibold hover:bg-white/25">
                Ir al curso
              </Link>
            )}
          </div>
        </div>

        <button key={`c${card.id}`} onClick={onOpen} className="album-float w-[230px] shrink-0 sm:w-[260px]" aria-label="Ver personaje">
          <div className="rounded-[22px]" style={{ boxShadow: `0 40px 90px -20px ${got ? color : "rgba(0,0,0,.6)"}` }}>
            <Cromo size="md" locked={!got} card={{ ...card, level: card.level ?? undefined, subtitle: got ? (card.course_title ?? "Personaje especial") : card.course_title }} />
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
  const r = RARITY[card.rarity] ?? RARITY.comun;
  const unlocked = !!card.unlocked_id;
  const shareUrl = `${baseUrl}/cromo/${card.unlocked_id}`;
  return (
    <Modal
      title={unlocked ? card.name : "Personaje por descubrir"}
      onClose={onClose}
      wide
    >
      <div className="grid gap-6 sm:grid-cols-[minmax(0,280px)_1fr]">
        <div className="mx-auto w-full max-w-[280px]">
          <Cromo
            size="lg"
            locked={!unlocked}
            card={{
              ...card,
              level: card.level ?? 1,
              subtitle: unlocked
                ? (card.course_title ?? "Personaje especial")
                : null,
            }}
          />
        </div>
        <div className="flex flex-col gap-4">
          <div>
            <span
              className="inline-block rounded-full px-3 py-1 text-sm font-bold"
              style={{ color: r.text, background: `${r.glow}` }}
            >
              {"✦".repeat(r.gems)} {r.label}
            </span>
            <p className="mt-3 text-ink-2">
              {card.course_title ? (
                <>
                  Personaje del curso <b>{card.course_title}</b>.
                </>
              ) : (
                card.description ||
                "Personaje especial: se consigue superando retos de la comunidad."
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
                      text={`¡He conseguido el personaje «${card.name}» en IA para Vivir Mejor! 🎴`}
                    />
                  </div>
                  {card.course_id && !card.earned && card.total > 0 && (
                    <div className="rounded-xl bg-page p-4">
                      <p className="font-medium">Acaba el curso para conseguir tu certificado: llevas {card.done} de {card.total} lecciones.</p>
                      <Link href={`/classroom/${card.course_id}`} className="mt-3 inline-block font-medium underline">
                        Ir al curso →
                      </Link>
                    </div>
                  )}
                  {card.course_id && card.earned && (
                    <Link
                      href={`/certificado/${card.unlocked_id}`}
                      className={`${btnPrimary} text-center`}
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
                  ? `Llevas ${card.done} de ${card.total} lecciones. ¡Termina el curso para desbloquearlo!`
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
                className="mt-4 inline-block font-medium underline"
              >
                Ir al curso →
              </Link>
            </div>
          ) : (
            <p className="rounded-xl bg-page p-4 text-ink-2">
              Este personaje se entrega por retos especiales. ¡Atento a la
              comunidad!
            </p>
          )}

          {isAdmin && <AwardForm cardId={card.id} />}
        </div>
      </div>
    </Modal>
  );
}

/** Lo que da en monedas cada día; aprobando todos los tests del curso, el doble (5.1). */
function AbilityBox({ card, isMe }: { card: AlbumItem; isMe: boolean }) {
  const base = albumCoins(card.total, false);
  if (card.holo) {
    return (
      <div className="rounded-xl bg-[linear-gradient(135deg,#ffe3f4,#fff6d6,#ddfff2,#e0efff,#f0e3ff)] p-4 text-[#3b2a55]">
        <p className="text-[13px] font-bold uppercase tracking-wider">✨ Dorado · curso aprobado entero</p>
        <p className="mt-1 text-[16px] font-medium">Da {base * 2} monedas al día (el doble).</p>
      </div>
    );
  }
  const who = isMe ? "Aprueba" : "Cuando apruebe";
  return (
    <div className="rounded-xl border border-dashed border-[#e2b54a] bg-[#fffbeb] p-4">
      <p className="text-[13px] font-bold uppercase tracking-wider text-[#b8740b]">🪙 Da {base} {base === 1 ? "moneda" : "monedas"} al día</p>
      {card.tests > 0 && (
        <p className="mt-1 text-[15px] text-ink-2">
          {`${who} todos los tests del curso (${card.tests_passed} de ${card.tests}) y se vuelve dorado: da el doble y +15 monedas.`}
          {!card.unlocked_id && " Primero hay que terminar el curso."}
        </p>
      )}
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
        Entregar este personaje a un miembro (admin)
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
        <circle cx="66" cy="66" r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="10" />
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
            <span className="text-[16px] font-bold text-white/50">/{total}</span>
          </div>
          <div className="mt-1 text-[11px] font-bold uppercase tracking-[.14em] text-white/60">personajes</div>
        </div>
      </div>
    </div>
  );
}
