"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import Coin from "@/components/coins/Coin";
import Modal, { btnPrimary, inputCls } from "@/components/Modal";
import { markPiquesSeen, playPique, tradeChoices } from "@/lib/client-actions";
import { burst, fireworks, haptic, sounds } from "@/lib/fx";
import { FOCO_TAKE, PIQUES, PIQUES_PER_WEEK, type PiqueKind } from "@/lib/game-rules";

type Member = { id: string; name: string; avatar: string | null; balance: number; shielded: boolean };
type Event = {
  id: string;
  kind: PiqueKind;
  actor_id: string;
  actor_name: string;
  target_name: string;
  amount: number;
  detail: string;
  revenge_of: string | null;
  created_at: string;
  revenged: number;
};
type Inspection = { league: string; people: number; target: { name: string; balance: number; take: number } | null; richestShielded: string | null };
type Opt = { id: string; name: string; image: string | null; focus: number; rarity: string; copies: number };

const ago = (sql: string, now: number) => {
  const m = Math.max(1, Math.round((now - Date.parse(sql.replace(" ", "T") + "Z")) / 6e4));
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`;
};

function Avatar({ m, size = 36 }: { m: { name: string; avatar: string | null }; size?: number }) {
  return m.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={m.avatar} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-full bg-[#ece8ff] font-bold text-[#3b2a8f]" style={{ width: size, height: size }}>
      {m.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function eventText(e: Event) {
  const p = PIQUES[e.kind];
  if (e.kind === "foco") return `${e.actor_name} le ha sacado ${e.amount} monedas a ${e.target_name} con ${p.name} ${e.revenge_of ? "(¡devuelta!) 🔁" : "😈"}`;
  if (e.kind === "inspeccion") return `${e.actor_name} ha mandado una Inspección a ${e.target_name}: ${e.amount} monedas repartidas 🏛️`;
  return `${e.actor_name} ha cerrado un Trato con ${e.target_name}: ${e.detail} 🤝`;
}

export default function PiquePanel({
  serverNow,
  left,
  balance,
  shielded,
  targets,
  inspection,
  against,
  unseen,
  feed,
  perWeek = PIQUES_PER_WEEK,
  peace = false,
}: {
  perWeek?: number;
  peace?: boolean;
  serverNow: number;
  left: number;
  balance: number;
  shielded: boolean;
  targets: Member[];
  inspection: Inspection;
  against: Event[];
  unseen: number;
  feed: Event[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState<{ kind: PiqueKind; revengeOf?: string; targetId?: string } | null>(null);

  // Al ver los avisos, se marcan como vistos (se quita el puntito rojo).
  useEffect(() => {
    if (unseen > 0) markPiquesSeen().then(() => router.refresh()).catch(() => {});
  }, [unseen, router]);

  return (
    <section id="piques" className="scroll-mt-44 rounded-[28px] bg-white shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_40px_rgba(0,0,0,.05)] p-6 sm:p-8">
      {peace && (
        <p className="mb-4 rounded-2xl bg-[#e8f7ee] px-4 py-3 text-[15px] font-semibold text-[#1f6f3a]">
          🕊️ Es la Semana de la paz: esta semana no hay piques y todo el mundo está protegido. ¡El lunes vuelven!
        </p>
      )}

      {/* Las reglas, a la vista */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className={`rounded-2xl p-3.5 text-[14px] ${shielded ? "bg-[#e8f7ee] text-[#1f6f3a]" : "bg-[#f3f1fb] text-ink-2"}`}>
          <b className="block text-[15px]">🛡️ Aprender te protege</b>
          {shielded ? "Hoy has completado una lección: nadie te puede hacer un pique hasta mañana." : "Si hoy completas una lección, nadie te podrá hacer un pique hasta mañana."}
        </div>
        <div className="rounded-2xl bg-[#f3f1fb] p-3.5 text-[14px] text-ink-2">
          <b className="block text-[15px]">💰 Solo el monedero</b>
          Se mueven monedas del monedero. Tu nivel y la clasificación no bajan nunca.
        </div>
        <div className="rounded-2xl bg-[#f3f1fb] p-3.5 text-[14px] text-ink-2">
          <b className="block text-[15px]">🃏 {perWeek === 1 ? "1 carta" : `${perWeek} cartas`} esta semana</b>
          {peace
            ? "Esta semana descansan."
            : left > 0
              ? left === 1
                ? "Esta semana todavía puedes usar una."
                : `Esta semana todavía puedes usar ${left}.`
              : "Ya las has usado esta semana. El lunes tienes más."}{" "}
          Devolverla no cuenta.
        </div>
      </div>

      {/* Lo que te han hecho */}
      {against.length > 0 && (
        <div className="mt-5 rounded-2xl border border-[#ffd0c9] bg-[#fff4f2] p-4">
          <h3 className="font-bold text-[#c92a2a]">⚡ Te han hecho un pique</h3>
          <ul className="mt-2 space-y-2">
            {against.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                <span>
                  {PIQUES[e.kind].emoji} <b>{e.actor_name}</b>{" "}
                  {e.kind === "foco"
                    ? `te ha sacado ${e.amount} monedas`
                    : e.kind === "inspeccion"
                      ? `te ha mandado una Inspección: has pagado ${e.amount}`
                      : `ha hecho un Trato contigo: ${e.detail}`}{" "}
                  <span className="text-mute">· {ago(e.created_at, serverNow)}</span>
                </span>
                {e.revenged ? (
                  <span className="text-[13px] font-semibold text-[#2f9e44]">✔ Devuelta</span>
                ) : (
                  <button
                    onClick={() => setOpen({ kind: "foco", revengeOf: e.id, targetId: e.actor_id })}
                    disabled={balance < PIQUES.foco.price}
                    className="rounded-full bg-[#e03131] px-4 py-1.5 text-[13px] font-bold text-white hover:brightness-110 disabled:opacity-40"
                  >
                    🔁 Devolvérsela · {PIQUES.foco.price} <Coin size={12} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Las tres cartas */}
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {(Object.keys(PIQUES) as PiqueKind[]).map((k) => {
          const p = PIQUES[k];
          const can = left > 0 && balance >= p.price;
          return (
            <div key={k} className="flex flex-col rounded-2xl border border-line bg-gradient-to-b from-white to-[#faf8ff] p-5">
              <div className="text-[44px] leading-none">{p.emoji}</div>
              <h3 className="mt-3 text-[18px] font-extrabold">{p.name}</h3>
              <p className="mt-1 flex-1 text-[14px] text-ink-2">{p.how}</p>
              {k === "inspeccion" && (
                <p className="mt-2 rounded-xl bg-page px-3 py-2 text-[13px] text-ink-2">
                  {inspection.target ? (
                    <>
                      Ahora le tocaría a <b>{inspection.target.name}</b> ({inspection.target.balance} <Coin size={11} />): pagaría{" "}
                      {inspection.target.take}.
                    </>
                  ) : (
                    "Ahora mismo no hay nadie en tu liga con monedas para inspeccionar."
                  )}
                </p>
              )}
              <button
                onClick={() => setOpen({ kind: k })}
                disabled={!can}
                className="mt-4 rounded-full bg-[#1b1240] px-4 py-2.5 text-[15px] font-bold text-white hover:bg-[#2c1f66] disabled:opacity-40"
              >
                {peace ? "Semana de la paz 🕊️" : left <= 0 ? "Ya la has usado esta semana" : balance < p.price ? `Te faltan monedas · ${p.price}` : <>Usar · {p.price} <Coin size={13} /></>}
              </button>
            </div>
          );
        })}
      </div>

      {/* Lo último */}
      <div className="mt-6">
        <h3 className="text-[16px] font-bold">Lo último en la escuela</h3>
        {feed.length === 0 ? (
          <p className="mt-1 text-[14px] text-mute">Todavía nadie ha usado una carta de pique. ¿Serás el primero?</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {feed.map((e) => (
              <li key={e.id} className="text-[14px] text-ink-2">
                {PIQUES[e.kind].emoji} {eventText(e)} <span className="text-mute">· {ago(e.created_at, serverNow)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {open && (
        <PiqueModal
          key={open.kind + (open.revengeOf ?? "")}
          kind={open.kind}
          revengeOf={open.revengeOf}
          fixedTarget={open.targetId}
          targets={targets}
          inspection={inspection}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}

function PiqueModal({
  kind,
  revengeOf,
  fixedTarget,
  targets,
  inspection,
  onClose,
}: {
  kind: PiqueKind;
  revengeOf?: string;
  fixedTarget?: string;
  targets: Member[];
  inspection: Inspection;
  onClose: () => void;
}) {
  const router = useRouter();
  const p = PIQUES[kind];
  const [q, setQ] = useState("");
  const [target, setTarget] = useState<string | null>(fixedTarget ?? null);
  const [opts, setOpts] = useState<{ give: Opt[]; take: Opt[] } | null>(null);
  const [give, setGive] = useState<string | null>(null);
  const [take, setTake] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return targets.filter((m) => !s || m.name.toLowerCase().includes(s)).slice(0, 30);
  }, [targets, q]);
  const chosen = targets.find((m) => m.id === target);

  function pick(id: string) {
    setTarget(id);
    setError("");
    if (kind === "trato") {
      setOpts(null);
      setGive(null);
      setTake(null);
      tradeChoices(id)
        .then(setOpts)
        .catch((e) => setError((e as Error).message));
    }
  }

  function go(ev: React.MouseEvent) {
    const btn = ev.currentTarget;
    setError("");
    start(async () => {
      try {
        const r = await playPique({ kind, targetId: target ?? undefined, give: give ?? undefined, take: take ?? undefined, revengeOf });
        sounds.coins();
        haptic([30, 40, 60]);
        burst(btn, { emoji: kind === "trato" ? ["🤝", "✨"] : ["coin"], count: 18, spread: 120, size: 11 });
        if (revengeOf) fireworks(3);
        setDone(
          kind === "foco"
            ? `${r.targetName} te ha pagado ${r.amount} monedas. ${revengeOf ? "¡Devuelta! 🔁" : "Le ha llegado un aviso… cuidado con la revancha 😈"}`
            : kind === "inspeccion"
              ? `${r.targetName} ha pagado ${r.amount} monedas y se han repartido en tu liga (${r.detail.toLowerCase()}).`
              : `Trato cerrado con ${r.targetName}: ${r.detail}. Ya tienes la copia que querías.`,
        );
        router.refresh();
      } catch (e) {
        sounds.wrong();
        setError((e as Error).message);
      }
    });
  }

  const title = revengeOf ? "🔁 Devolvérsela" : `${p.emoji} ${p.name}`;

  if (done) {
    return (
      <Modal title={title} onClose={onClose}>
        <p className="text-[17px]">{done}</p>
        <button onClick={onClose} className={`${btnPrimary} mt-5 w-full`}>
          ¡Genial!
        </button>
      </Modal>
    );
  }

  return (
    <Modal title={title} onClose={onClose} wide={kind === "trato"}>
      <p className="text-[15px] text-ink-2">
        {revengeOf ? `Un Foco mediático a quien te la hizo: pagas ${p.price} y te devuelve ${FOCO_TAKE}. No gasta tu carta de la semana.` : p.how}
      </p>

      {kind === "inspeccion" ? (
        <div className="mt-4 rounded-2xl bg-page p-4 text-[15px]">
          <p>
            Tu liga esta semana: <b>{inspection.league}</b> ({inspection.people} {inspection.people === 1 ? "persona" : "personas"}).
          </p>
          {inspection.target ? (
            <p className="mt-1">
              El que más monedas tiene guardadas es <b>{inspection.target.name}</b> ({inspection.target.balance} <Coin size={13} />). Pagaría{" "}
              <b>{inspection.target.take}</b> y se repartirían entre los demás de la liga, tú incluido.
            </p>
          ) : (
            <p className="mt-1">Ahora mismo no hay nadie en tu liga con monedas para inspeccionar.</p>
          )}
          {inspection.richestShielded && (
            <p className="mt-1 text-[13px] text-mute">🛡️ {inspection.richestShielded} tiene más, pero hoy ha aprendido y está protegido.</p>
          )}
        </div>
      ) : (
        <>
          {!fixedTarget && (
            <>
              <input className={`${inputCls} mt-4`} placeholder="Busca a un miembro…" value={q} onChange={(e) => setQ(e.target.value)} />
              <ul className="mt-2 max-h-[260px] space-y-1 overflow-y-auto">
                {list.length === 0 && <li className="px-2 py-3 text-[14px] text-mute">No hay nadie con ese nombre.</li>}
                {list.map((m) => (
                  <li key={m.id}>
                    <button
                      onClick={() => pick(m.id)}
                      disabled={m.shielded}
                      className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition ${
                        target === m.id ? "bg-[#ece8ff]" : "hover:bg-page"
                      } disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <Avatar m={m} />
                      <span className="flex-1 font-semibold">{m.name}</span>
                      {m.shielded ? (
                        <span className="text-[13px] text-[#2f9e44]">🛡️ Ha aprendido hoy</span>
                      ) : (
                        <span className="text-[13px] text-mute">
                          {m.balance} <Coin size={12} />
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {fixedTarget && chosen && (
            <div className="mt-4 flex items-center gap-3 rounded-xl bg-page px-3 py-2.5">
              <Avatar m={chosen} />
              <b className="flex-1">{chosen.name}</b>
              {chosen.shielded ? <span className="text-[13px] text-[#2f9e44]">🛡️ Hoy está protegido</span> : null}
            </div>
          )}

          {kind === "trato" && target && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {!opts ? (
                <p className="text-[14px] text-mute">Mirando sus cromos…</p>
              ) : (
                (
                  [
                    ["Tú das (una copia que te sobra)", opts.give, give, setGive, "No tienes copias de cromos que también tenga."],
                    ["Te llevas (una copia suya)", opts.take, take, setTake, "No tiene copias de cromos que tú también tengas."],
                  ] as const
                ).map(([label, items, sel, setSel, empty]) => (
                  <div key={label}>
                    <p className="mb-2 text-[14px] font-bold">{label}</p>
                    {items.length === 0 ? (
                      <p className="text-[13px] text-mute">{empty}</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {items.map((o) => (
                          <button
                            key={o.id}
                            onClick={() => setSel(o.id)}
                            disabled={(sel === give ? take : give) === o.id}
                            title={(sel === give ? take : give) === o.id ? "Ya lo has elegido en el otro lado" : undefined}
                            className={`w-[76px] rounded-xl p-1 text-center text-[11px] leading-tight transition disabled:opacity-30 ${
                              sel === o.id ? "bg-[#ece8ff] ring-2 ring-[#6d4aff]" : "hover:bg-page"
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={o.image ?? ""}
                              alt=""
                              className="mx-auto h-[84px] w-[60px] rounded-lg object-cover"
                              style={{ objectPosition: `50% ${o.focus}%` }}
                            />
                            <span className="mt-1 block truncate font-semibold">{o.name}</span>
                            <span className="text-mute">
                              {o.copies} {o.copies === 1 ? "copia" : "copias"}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {error && <p className="mt-3 text-[14px] font-semibold text-[#e03131]">{error}</p>}

      <button
        onClick={go}
        disabled={
          pending ||
          (kind === "inspeccion" ? !inspection.target : !target || chosen?.shielded || (kind === "trato" && (!give || !take)))
        }
        className={`${btnPrimary} mt-5 w-full`}
      >
        {pending
          ? "Un momento…"
          : kind === "foco"
            ? chosen
              ? `Sacarle ${FOCO_TAKE} monedas a ${chosen.name} · pagas ${p.price}`
              : "Elige a un miembro"
            : kind === "inspeccion"
              ? `Mandar la Inspección · pagas ${p.price}`
              : give && take
                ? `Cerrar el Trato · pagas ${p.price}`
                : target
                  ? "Elige qué das y qué te llevas"
                  : "Elige a un miembro"}
      </button>
    </Modal>
  );
}
