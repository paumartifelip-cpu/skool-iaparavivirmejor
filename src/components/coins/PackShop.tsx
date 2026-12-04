"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import AlbumLogo from "@/components/AlbumLogo";
import Coin from "@/components/coins/Coin";
import Cromo from "@/components/Cromo";
import { buyPack } from "@/lib/client-actions";
import type { PackDrop } from "@/lib/coin-actions";
import { fireworks, haptic, rain, sounds } from "@/lib/fx";
import Walkout from "@/components/club/Walkout";

export type Pack = { id: string; name: string; emoji: string; price: number; was?: number; cards: number; odds: Record<string, number> };

const GLOW: Record<string, string> = { comun: "transparent", plata: "#e4ecf7", oro: "#ffc928" };
const LABEL: Record<string, string> = { comun: "Normal", plata: "Plata", oro: "Oro" };

/** Sobres de la tienda: comprar, abrir el sobre y descubrir las cartas una a una. */
export default function PackShop({ packs, balance, owned }: { packs: Pack[]; balance: number; owned: number }) {
  const router = useRouter();
  const [opening, setOpening] = useState<{ pack: Pack; drops: PackDrop[] } | null>(null);
  const [pending, start] = useTransition();
  // Saldo tras la última compra, mientras el sobre está abierto (al cerrarlo manda el del servidor)
  const [last, setLast] = useState<number | null>(null);
  const wallet = last ?? balance;

  function buy(pack: Pack) {
    start(async () => {
      try {
        const r = await buyPack(pack.id);
        setLast(r.balance);
        setOpening({ pack, drops: r.drops });
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {packs.map((p) => {
          const can = owned > 0 && wallet >= p.price;
          return (
            <div key={p.id} className="flex flex-col gap-3 rounded-xl border border-[#d9ccff] bg-[linear-gradient(135deg,#f4efff,#fff7e0)] p-4">
              <div className="flex items-start gap-3">
                <PackArt name={p.name} small />
                <div className="min-w-0">
                  <h3 className="font-bold">{p.name}</h3>
                  <p className="text-[14px] text-ink-2">
                    {p.cards} copias de tus cromos para subirlos de nivel.
                  </p>
                  <p className="mt-1 text-[12px] text-mute">
                    Normal {p.odds.comun} % · Plata {p.odds.plata} % · Oro {p.odds.oro} %
                  </p>
                </div>
              </div>
              <button
                disabled={!can || pending}
                onClick={() => buy(p)}
                className="self-start rounded-full bg-[#6d4aff] px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                {pending ? "Abriendo…" : owned === 0 ? "Primero consigue un cromo" : can ? "Comprar · " : "Te faltan monedas · "}
                {!pending && owned > 0 && (
                  <>
                    {p.was && <s className="mr-1 opacity-60">{p.was}</s>}
                    {p.price} <Coin />
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
      {opening && (
        <PackOpening
          key={opening.drops.map((d) => d.card_id).join()}
          pack={opening.pack}
          drops={opening.drops}
          canAgain={wallet >= opening.pack.price}
          onAgain={() => buy(opening.pack)}
          onClose={() => {
            setOpening(null);
            setLast(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function PackArt({ name, small = false }: { name: string; small?: boolean }) {
  return (
    <div
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-[14px] border-2 border-white/40 text-center font-black text-white shadow-[0_10px_30px_rgba(80,40,200,.45)] ${
        small ? "h-[84px] w-[60px] text-[8px]" : "h-[min(360px,55dvh)] w-[min(250px,38dvh)] text-[18px]"
      }`}
      style={{
        background:
          "linear-gradient(115deg, transparent 30%, rgba(255,255,255,.35) 45%, transparent 60%), repeating-linear-gradient(45deg, rgba(255,255,255,.06) 0 8px, transparent 8px 16px), linear-gradient(160deg,#7b5cff,#2d1b8f 55%,#140b45)",
      }}
    >
      <div>
        <AlbumLogo size={small ? 26 : 96} className="mx-auto drop-shadow-[0_6px_14px_rgba(0,0,0,.35)]" />
        <div className="mt-1 tracking-[.18em]">{name.toUpperCase()}</div>
        {!small && <div className="mt-2 text-[11px] font-bold tracking-[.3em] text-white/60">IA PARA VIVIR MEJOR</div>}
      </div>
      {/* Tira de arriba, como un sobre de verdad */}
      <div className="absolute inset-x-0 top-0 h-[8%] border-b border-dashed border-white/40 bg-white/10" />
    </div>
  );
}

export function PackOpening({
  pack,
  drops,
  canAgain,
  onAgain,
  onClose,
}: {
  pack: Pack;
  drops: PackDrop[];
  canAgain?: boolean;
  onAgain?: () => void;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<"pack" | "tearing" | "walkout" | "cards">("pack");
  const [flipped, setFlipped] = useState<boolean[]>(() => drops.map(() => false));
  const packRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  const done = flipped.every(Boolean);
  const best = drops.some((d) => d.rarity === "oro") ? "oro" : drops.some((d) => d.rarity === "plata") ? "plata" : "comun";
  const star = drops.find((d) => d.rarity === "oro");

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sounds.heartbeat();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  function tear() {
    if (phase !== "pack") return;
    setPhase("tearing");
    sounds.riser(1);
    sounds.drumroll(1);
    haptic([10, 40, 10, 40, 10, 40]);
    packRef.current?.animate(
      [
        { transform: "scale(1) rotate(0)" },
        { transform: "scale(1.05) rotate(-3deg)", offset: 0.25 },
        { transform: "scale(1.08) rotate(3deg)", offset: 0.5 },
        { transform: "scale(1.12) rotate(-2deg)", offset: 0.8 },
        { transform: "scale(1.6) rotate(0)", opacity: 0 },
      ],
      { duration: 1100, easing: "ease-in", fill: "forwards" },
    );
    setTimeout(() => {
      sounds.impact();
      // Si hay un cromo de oro, primero «la salida»
      if (best === "oro") return setPhase("walkout");
      if (best !== "comun") sounds.shimmer();
      setPhase("cards");
    }, 1100);
  }

  function flip(i: number) {
    if (phase !== "cards" || flipped[i]) return;
    setFlipped((f) => f.map((v, k) => (k === i ? true : v)));
    const d = drops[i];
    if (d.rarity === "oro") {
      sounds.legendary();
      rain(["coin", "✨", "⭐"], 40, 2600);
      fireworks(6);
      haptic([40, 40, 80]);
    } else if (d.rarity === "plata") {
      sounds.shimmer();
      sounds.fanfare();
      fireworks(3);
      haptic([20, 40, 20]);
    } else {
      sounds.pop();
      haptic(12);
    }
  }

  function flipAll() {
    flipped.forEach((v, i) => !v && setTimeout(() => flip(i), i * 260));
  }

  const many = drops.length > 4;
  const w = many
    ? "w-[min(140px,21vw,calc((100dvh-280px)*0.36))]"
    : "w-[min(210px,28vw,calc((100dvh-260px)*0.714))]";

  // En <body>: tapa toda la pantalla aunque se abra dentro del fondo del juego
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pack.name}
      className="cr-fade fixed inset-0 z-[70] overflow-y-auto text-white"
      style={{ background: "radial-gradient(circle at 50% 40%, #2a1f5c 0%, #0b0a18 65%, #050509 100%)" }}
    >
      <button
        onClick={onClose}
        aria-label="Cerrar"
        className="absolute right-4 top-4 z-20 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-xl text-white/80 hover:bg-white/20"
      >
        ×
      </button>
      {phase === "walkout" && star && (
        <Walkout
          color="#ffc928"
          clues={[
            { small: "Ha salido algo especial", big: "Oro" },
            ...(star.course_title ? [{ small: "Del curso", big: star.course_title }] : []),
          ]}
          onDone={() => setPhase("cards")}
          doneLabel="Ver todo el sobre"
        >
          <div className="w-[min(240px,60vw)]">
            <Cromo size="md" interactive={false} card={{ ...star, subtitle: star.course_title, level: star.level }} />
          </div>
        </Walkout>
      )}
      <div className="flex min-h-full flex-col items-center justify-center gap-6 px-4 py-8">
        {phase !== "cards" ? (
          <Fragment key="pack">
            <p className="text-[24px] font-bold">{phase === "pack" ? `Tu ${pack.name.toLowerCase()}` : "Abriendo…"}</p>
            <div ref={packRef} onClick={tear} className={phase === "pack" ? "cr-float cursor-pointer" : ""}>
              <PackArt name={pack.name} />
            </div>
            {phase === "pack" && (
              <button onClick={tear} className="cr-pulse rounded-full px-6 py-3 text-[15px] font-bold" style={{ background: "#fff", color: "#1b1240" }}>
                ✂️ Toca el sobre para abrirlo
              </button>
            )}
          </Fragment>
        ) : (
          <Fragment key="cards">
            <p className="text-[22px] font-bold">
              {done ? "¡Sobre abierto!" : "Toca cada carta para darle la vuelta"}
            </p>
            <div className={`flex flex-wrap justify-center gap-4 ${many ? "max-w-[760px]" : ""}`}>
              {drops.map((d, i) => (
                <div key={i} className={`cr-appear ${w}`} style={{ animationDelay: `${i * 0.08}s` }}>
                  <button onClick={() => flip(i)} className="block w-full [perspective:1000px]" aria-label="Dar la vuelta">
                    {flipped[i] ? (
                      <div key="front" className="cr-flip-in">
                        <Cromo size="sm" interactive={false} card={{ ...d, subtitle: d.course_title, level: d.level }} />
                      </div>
                    ) : (
                      <div
                        key="back"
                        className={`aspect-[5/7] w-full rounded-[18px] p-[6px] transition-transform hover:-translate-y-1 ${
                          d.rarity !== "comun" ? "cr-pulse" : ""
                        }`}
                        style={{
                          background: "linear-gradient(145deg,#3a3f63,#151726)",
                          boxShadow: d.rarity === "comun" ? "0 6px 20px rgba(0,0,0,.4)" : `0 0 26px ${GLOW[d.rarity]}, 0 0 50px ${GLOW[d.rarity]}88`,
                        }}
                      >
                        <div
                          className="grid h-full place-items-center rounded-[13px] border border-white/10"
                          style={{ background: "radial-gradient(circle at 50% 40%, #4a4fb0, #171a3d 72%)" }}
                        >
                          <span className="text-[40px] font-black text-white/85">?</span>
                        </div>
                      </div>
                    )}
                  </button>
                  <div className={`mt-2 text-center text-[12px] transition-opacity duration-500 ${flipped[i] ? "opacity-100" : "opacity-0"}`}>
                    <div className="font-bold" style={{ color: d.rarity === "comun" ? "#fff" : GLOW[d.rarity] }}>
                      +1 copia · {LABEL[d.rarity]}
                    </div>
                    <div className="text-white/60">
                      {d.need === null ? "Nivel máximo" : `${Math.min(d.copies, d.need)}/${d.need} para nivel ${d.level + 1}`}
                    </div>
                    {d.need !== null && (
                      <div className="mx-auto mt-1 h-1.5 w-[80%] overflow-hidden rounded-full bg-white/15">
                        <div className="h-full rounded-full bg-[#ffcd2e]" style={{ width: `${Math.min(100, (d.copies / d.need) * 100)}%` }} />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {!done ? (
                <button onClick={flipAll} className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-bold hover:bg-white/10">
                  Darles la vuelta a todas
                </button>
              ) : (
                <>
                  <Link href="/album" className="rounded-full px-5 py-2.5 text-sm font-bold" style={{ background: "#fff", color: "#1b1240" }}>
                    ⬆️ Subir de nivel en el álbum
                  </Link>
                  {canAgain && onAgain && (
                    <button onClick={onAgain} className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-bold hover:bg-white/10">
                      Abrir otro · {pack.price} <Coin />
                    </button>
                  )}
                  <button onClick={onClose} className="rounded-full px-5 py-2.5 text-sm text-white/60 underline hover:text-white">
                    Cerrar
                  </button>
                </>
              )}
            </div>
          </Fragment>
        )}
      </div>
    </div>,
    document.body,
  );
}
