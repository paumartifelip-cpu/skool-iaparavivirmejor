"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { awardCard, upgradeCard } from "@/lib/client-actions";
import { cardRate, LEVEL_COST, MAX_LEVEL } from "@/lib/card-levels";
import { fireworks, haptic, sounds } from "@/lib/fx";
import Coin from "./coins/Coin";
import AlbumLogo from "./AlbumLogo";
import Cromo, { RARITY } from "./Cromo";
import Modal, { btnPrimary, inputCls } from "./Modal";
import ShareButtons from "./ShareButtons";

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
  level: number | null;
  copies: number | null;
  total: number;
  done: number;
};

type Filter = "todos" | "tengo" | "faltan" | "especiales";

export default function AlbumView({
  cards,
  ownerName,
  isMe,
  isAdmin,
  baseUrl,
  balance = 0,
}: {
  cards: AlbumItem[];
  ownerName: string;
  isMe: boolean;
  isAdmin: boolean;
  baseUrl: string;
  balance?: number;
}) {
  const [filter, setFilter] = useState<Filter>("todos");
  const [open, setOpen] = useState<AlbumItem | null>(null);
  const owned = cards.filter((c) => c.unlocked_id);
  const pct = cards.length
    ? Math.round((owned.length / cards.length) * 100)
    : 0;
  const shown = useMemo(
    () =>
      cards.filter((c) =>
        filter === "tengo"
          ? c.unlocked_id
          : filter === "faltan"
            ? !c.unlocked_id
            : filter === "especiales"
              ? !c.course_id
              : true,
      ),
    [cards, filter],
  );
  const byRarity = (r: string) => owned.filter((c) => c.rarity === r).length;
  const holos = owned.filter((c) => c.holo).length;

  return (
    <>
      <section
        className="relative mb-6 overflow-hidden rounded-[24px] text-white shadow-[0_20px_50px_-20px_rgba(45,27,143,.55)]"
        style={{ background: "linear-gradient(130deg,#0f0c29 0%,#231a63 48%,#0b2447 100%)" }}
      >
        {/* Brillos de fondo */}
        <div className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-[#7b5cff] opacity-40 blur-[90px]" />
        <div className="pointer-events-none absolute -bottom-28 right-10 h-72 w-72 rounded-full bg-[#ffb400] opacity-25 blur-[100px]" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[.07]"
          style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1px)", backgroundSize: "18px 18px" }}
        />

        <div className="relative flex flex-col gap-8 p-6 sm:p-8 md:flex-row md:items-center">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 py-1 pl-1.5 pr-3 backdrop-blur">
              <AlbumLogo size={26} />
              <span className="text-[12px] font-bold uppercase tracking-[.18em] text-white/80">Álbum de cromos</span>
            </div>
            <h1 className="mt-4 text-[34px] font-extrabold leading-[1.05] tracking-tight sm:text-[40px]">
              {isMe ? "Mi álbum" : `Álbum de ${ownerName}`}
            </h1>
            <p className="mt-2 max-w-[560px] text-[15px] leading-relaxed text-white/70">
              {isMe
                ? "Termina un curso y consigue el cromo de su personaje. Aprueba sus tests y se vuelve holográfico, con su habilidad especial."
                : `${ownerName} lleva ${owned.length} de ${cards.length} cromos.`}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {[
                { n: byRarity("plata"), label: "de plata", color: "#d7e0ea" },
                { n: byRarity("oro"), label: "de oro", color: "#ffcd2e" },
                { n: holos, label: "holográficos", color: "#c4a6ff", holo: true },
              ].map((s) => (
                <span
                  key={s.label}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.07] px-3.5 py-1.5 text-[13px] backdrop-blur"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      background: s.holo ? "conic-gradient(#ff7ad9,#7bdcff,#c4a6ff,#ffe27a,#ff7ad9)" : s.color,
                      boxShadow: `0 0 10px ${s.color}`,
                    }}
                  />
                  <b className="tabular-nums" style={{ color: s.color }}>
                    {s.n}
                  </b>
                  <span className="text-white/70">{s.label}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-center gap-6 sm:gap-8">
            <Fan cards={owned} />
            <Ring pct={pct} have={owned.length} total={cards.length} />
          </div>
        </div>

        {/* Barra de progreso fina abajo */}
        <div className="relative h-1.5 w-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-[#7b5cff] via-[#ff7ad9] to-[#ffcd2e] shadow-[0_0_12px_rgba(255,205,46,.8)]"
            style={{ width: `${Math.max(pct, 1)}%` }}
          />
        </div>
      </section>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["todos", `Todos (${cards.length})`],
              ["tengo", `Conseguidos (${owned.length})`],
              ["faltan", `Me faltan (${cards.length - owned.length})`],
              ["especiales", "Especiales"],
            ] as [Filter, string][]
          ).map(([f, label]) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${filter === f ? "bg-ink text-white" : "bg-white text-ink-2 ring-1 ring-line hover:bg-page"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {isAdmin && (
          <Link
            href="/album/gestionar"
            className="text-sm font-medium text-mute underline hover:text-ink"
          >
            Gestionar cromos especiales
          </Link>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-line bg-white p-10 text-center text-mute">
          {filter === "especiales"
            ? "Todavía no hay cromos especiales."
            : "No hay cromos aquí."}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
          {shown.map((c) => (
            <button
              key={c.id}
              onClick={() => setOpen(c)}
              className="text-left transition hover:-translate-y-1"
            >
              <Cromo
                size="sm"
                locked={!c.unlocked_id}
                card={{
                  ...c,
                  level: c.level ?? undefined,
                  subtitle: c.unlocked_id
                    ? (c.course_title ?? "Cromo especial")
                    : c.course_title,
                }}
              />
              {!c.unlocked_id && c.course_id && c.total > 0 && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full bg-brand"
                    style={{ width: `${(c.done / c.total) * 100}%` }}
                  />
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {open && (
        <CardModal
          card={open}
          isMe={isMe}
          isAdmin={isAdmin}
          balance={balance}
          ownerName={ownerName}
          baseUrl={baseUrl}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

function CardModal({
  card,
  isMe,
  isAdmin,
  balance,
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
  const [level, setLevel] = useState(card.level ?? 1);
  return (
    <Modal
      title={unlocked ? card.name : "Cromo por descubrir"}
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
              level,
              subtitle: unlocked
                ? (card.course_title ?? "Cromo especial")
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
                  Cromo del curso <b>{card.course_title}</b>.
                </>
              ) : (
                card.description ||
                "Cromo especial: se consigue superando retos de la comunidad."
              )}
            </p>
          </div>

          {unlocked && <LevelBox card={card} isMe={isMe} balance={balance} level={level} setLevel={setLevel} />}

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
                  {card.course_id && (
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

/** Nivel del cromo: cuánto produce al día y botón para subirlo con copias de los sobres y monedas. */
function LevelBox({
  card,
  isMe,
  balance,
  level,
  setLevel,
}: {
  card: AlbumItem;
  isMe: boolean;
  balance: number;
  level: number;
  setLevel: (n: number) => void;
}) {
  const router = useRouter();
  const [copies, setCopies] = useState(card.copies ?? 0);
  const [wallet, setWallet] = useState(balance);
  const [pending, start] = useTransition();
  const cost = level < MAX_LEVEL ? LEVEL_COST[level] : null;
  const rate = cardRate(card.rarity, level, card.holo);
  const can = !!cost && copies >= cost.copies && wallet >= cost.coins;

  function up() {
    start(async () => {
      try {
        const r = await upgradeCard(card.id);
        setLevel(r.level);
        setCopies(r.copies);
        setWallet(r.balance);
        sounds.legendary();
        haptic([30, 40, 60, 40, 90]);
        fireworks(6);
        router.refresh();
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  return (
    <div className="rounded-xl border border-[#ffe08a] bg-[#fffaf0] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-bold">
          Nivel {level} de {MAX_LEVEL}{" "}
          <span className="tracking-[.15em] text-[#e0a000]">
            {"★".repeat(level)}
            <span className="text-[#e5e5ea]">{"★".repeat(MAX_LEVEL - level)}</span>
          </span>
        </div>
        <div className="text-[14px] text-ink-2">
          Produce <b>{rate}</b> <Coin /> al día
        </div>
      </div>
      {cost ? (
        <>
          <div className="mt-3 flex items-center gap-2 text-[13px]">
            <span className="text-mute">Copias</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#f0e6cc]">
              <div className="h-full rounded-full bg-[#ffcd2e]" style={{ width: `${Math.min(100, (copies / cost.copies) * 100)}%` }} />
            </div>
            <b className="tabular-nums">
              {copies}/{cost.copies}
            </b>
          </div>
          {isMe && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                onClick={up}
                disabled={!can || pending}
                className="rounded-full bg-[#e09a00] px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                {pending ? "Subiendo…" : `⬆️ Subir a nivel ${level + 1} · ${cost.coins}`} <Coin />
              </button>
              <span className="text-[13px] text-mute">
                {copies < cost.copies ? (
                  <>
                    Consigue copias en los{" "}
                    <Link href="/tienda" className="text-[#0071e3] hover:underline">
                      sobres de la tienda
                    </Link>
                    .
                  </>
                ) : wallet < cost.coins ? (
                  "Te faltan monedas."
                ) : (
                  `Producirá ${cardRate(card.rarity, level + 1, card.holo)} al día.`
                )}
              </span>
            </div>
          )}
        </>
      ) : (
        <p className="mt-2 text-[14px] font-semibold text-[#8a5a00]">¡Nivel máximo! 🏆</p>
      )}
    </div>
  );
}

/** Habilidad especial: oculta hasta que el cromo es holográfico (curso terminado + todos sus tests aprobados). */
function AbilityBox({ card, isMe }: { card: AlbumItem; isMe: boolean }) {
  if (card.holo) {
    return (
      <div className="rounded-xl bg-[linear-gradient(135deg,#ffe3f4,#fff6d6,#ddfff2,#e0efff,#f0e3ff)] p-4 text-[#3b2a55]">
        <p className="text-[13px] font-bold uppercase tracking-wider">
          ✦ Cromo holográfico · Habilidad especial
        </p>
        <p className="mt-1 text-[16px] font-medium">
          {card.ability || "Este personaje aún no tiene habilidad."}
        </p>
      </div>
    );
  }
  const who = isMe ? "Aprueba" : "Cuando apruebe";
  return (
    <div className="rounded-xl border border-dashed border-[#e2b54a] bg-[#fffbeb] p-4">
      <p className="text-[13px] font-bold uppercase tracking-wider text-[#b8740b]">
        🔒 Habilidad especial oculta
      </p>
      <p className="mt-1 text-[15px] text-ink-2">
        {card.tests === 0
          ? "Este curso todavía no tiene test. Cuando lo tenga, aprobarlo hará el cromo holográfico y desbloqueará su habilidad."
          : `${who} todos los tests del curso (${card.tests_passed} de ${card.tests}) y el cromo se vuelve holográfico, desbloquea la habilidad y da +15 monedas.`}
        {!card.unlocked_id &&
          card.tests > 0 &&
          " Primero hay que terminar el curso."}
      </p>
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

const RANK: Record<string, number> = { oro: 3, plata: 2, comun: 1 };

/** Tus tres mejores cromos en abanico (o huecos por llenar). */
function Fan({ cards }: { cards: AlbumItem[] }) {
  const best = [...cards]
    .sort((a, b) => (RANK[b.rarity] ?? 0) + (b.holo ? 4 : 0) - ((RANK[a.rarity] ?? 0) + (a.holo ? 4 : 0)))
    .slice(0, 3);
  const slots = [best[1], best[0], best[2]];
  const pose = ["-rotate-[12deg] translate-x-6 translate-y-2", "z-10 -translate-y-1", "rotate-[12deg] -translate-x-6 translate-y-2"];
  return (
    <div className="hidden items-center sm:flex">
      {slots.map((c, i) => (
        <div
          key={i}
          className={`relative aspect-[5/7] w-[78px] overflow-hidden rounded-[12px] border-2 shadow-[0_12px_30px_rgba(0,0,0,.45)] transition-transform duration-300 hover:-translate-y-3 ${pose[i]} ${
            c ? "border-white/70" : "border-dashed border-white/25 bg-white/[.04]"
          }`}
          style={c && c.rarity !== "comun" ? { borderColor: c.rarity === "oro" ? "#ffcd2e" : "#d7e0ea" } : undefined}
        >
          {c?.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.image} alt={c.name} className="h-full w-full object-cover" style={{ objectPosition: `50% ${c.focus}%` }} />
          ) : (
            <div className="grid h-full place-items-center text-[22px] font-black text-white/25">?</div>
          )}
        </div>
      ))}
    </div>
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
          <div className="mt-1 text-[11px] font-bold uppercase tracking-[.14em] text-white/60">cromos</div>
        </div>
      </div>
    </div>
  );
}
