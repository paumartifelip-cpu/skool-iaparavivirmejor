"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Children, useRef, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Coin from "@/components/rewards/coins/Coin";
import { Plegable, VerMas } from "@/components/game/Movil";
import { vmBuyBundle, vmBuyCharacter, vmBuyExtra, vmBuyPack, vmBuyProtector, vmOpenPack } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { KIND_COLOR, KIND_NAME, TIERS, type Tier } from "@/lib/game/vm-rules";
import type { ShopChar } from "@/lib/game/vm-cards";
import VmPackReveal, { type Drop } from "./VmPackReveal";

type Prices = {
  pack: number;
  big: { n: number; price: number };
  gold: number;
  extra: { price: number; bought: number; max: number };
  protector: { price: number; have: number; max: number };
  off: number;
};

// Estanterías por forma: Normal, Plata y Oro (Oro es la mejor)
const SHELVES: { id: Tier; title: string }[] = [
  { id: "comun", title: "⚪ Normales" },
  { id: "plata", title: "🥈 Plata" },
  { id: "oro", title: "🥇 Oro" },
];
const POS = "50% 12%"; // las caras están arriba: que no se corten las cabezas

/** Precio con la moneda de oro de la escuela. */
function Price({ n, size = 15, className = "" }: { n: number; size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 font-semibold tabular-nums ${className}`} style={{ fontSize: size }}>
      <Coin size={size + 1} />
      {n.toLocaleString("es-ES")}
    </span>
  );
}

/** La tienda del juego, estilo tienda de consola: sobres por abrir, destacado, estantes por tipo y ficha de cada producto. */
export default function VmStore({ chars, coins, packs, prices }: { chars: ShopChar[]; coins: number; packs: number; prices: Prices }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [opening, setOpening] = useState<{ n: number; drop: Drop } | null>(null);
  const deals = chars.filter((c) => c.deal);
  const hero = [...deals].sort((a, b) => b.full - a.full)[0];
  const product = open ? chars.find((c) => c.id === open) : null;

  function openPack() {
    setToast(null);
    start(async () => {
      try {
        const r = await vmOpenPack();
        setOpening((o) => ({ n: (o?.n ?? 0) + 1, drop: r.drop }));
      } catch (e) {
        sounds.wrong();
        setToast({ ok: false, text: (e as Error).message });
      }
    });
  }

  function buy(fn: () => Promise<unknown>, ok: string) {
    setToast(null);
    start(async () => {
      try {
        await fn();
        sounds.coins();
        setToast({ ok: true, text: ok });
        setOpen(null);
        router.refresh();
      } catch (e) {
        sounds.wrong();
        setToast({ ok: false, text: (e as Error).message });
      }
    });
  }
  const buyChar = (c: ShopChar) => buy(() => vmBuyCharacter(c.id), `¡${c.name} es tuyo! Equípalo en Mis personajes.`);

  return (
    <div className="space-y-12 max-sm:space-y-7">
      {opening && (
        <VmPackReveal
          key={opening.n}
          drop={opening.drop}
          onClose={() => {
            setOpening(null);
            router.refresh();
          }}
        />
      )}

      {/* Barra de la tienda: secciones y saldo */}
      <div className="max-sm:hidden sticky top-[110px] z-30 -mx-3 flex items-center gap-2 rounded-full px-3 py-2 backdrop-blur-xl [background:rgba(8,12,24,.75)]">
        <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {[
            ...(packs > 0 ? [["#tus-sobres", `Tus sobres (${packs})`]] : []),
            ["#destacado", "Destacado"],
            ["#sobres", "Sobres y ventajas"],
            ...SHELVES.filter((b) => chars.some((c) => c.tier === b.id)).map((b) => [`#${b.id}`, b.title.slice(b.title.indexOf(" ") + 1)]),
          ].map(([href, label]) => (
            <a key={href} href={href} className="shrink-0 rounded-full px-4 py-2 text-[14px] font-medium text-white/70 transition hover:bg-white/10 hover:text-white">
              {label}
            </a>
          ))}
        </nav>
        <span className="flex shrink-0 items-center gap-2 rounded-full bg-white/10 px-4 py-2 ring-1 ring-white/15">
          <Price n={coins} size={16} />
        </span>
      </div>

      {/* Tus sobres por abrir (siempre arriba cuando tienes alguno) */}
      {packs > 0 && (
        <section id="tus-sobres" className="scroll-mt-40">
          <button
            type="button"
            onClick={openPack}
            disabled={pending}
            className="flex w-full items-center justify-between gap-4 rounded-[26px] max-sm:flex-col max-sm:items-stretch max-sm:p-5 max-sm:text-center bg-[linear-gradient(120deg,#1b2a55,#3b1d6e)] p-6 text-left ring-1 ring-white/15 transition enabled:hover:scale-[1.01] enabled:hover:shadow-[0_0_50px_-10px_rgba(123,47,247,.7)] disabled:opacity-70"
          >
            <span>
              <span className="block text-[22px] font-semibold">
                🎁 {packs === 1 ? "Tienes 1 sobre por abrir" : `Tienes ${packs} sobres por abrir`}
              </span>
              <span className="mt-1 block text-[15px] text-white/65 max-sm:hidden">
                Cada sobre trae un personaje del juego. Si ya lo tienes, va a tu montón de repetidas para Puzles.
              </span>
            </span>
            <span className="shrink-0 rounded-full vm-white px-6 py-3 text-[16px] font-semibold max-sm:min-h-14 max-sm:content-center">Abrir<span className="sm:hidden"> {packs === 1 ? "mi sobre" : "un sobre"}</span></span>
          </button>
        </section>
      )}

      {/* Destacado: la gran oferta del día y las otras dos */}
      {hero && (
        <section id="destacado" className="scroll-mt-40 grid gap-4 max-sm:gap-2.5 lg:grid-cols-[1.7fr_1fr]">
          <button
            type="button"
            onClick={() => setOpen(hero.id)}
            className="ps-sel ps-big group relative min-h-[360px] overflow-hidden rounded-[28px] max-sm:min-h-[190px] max-sm:rounded-[24px] text-left ring-1 ring-white/15"
          >
            {hero.image && <Portrait src={hero.image} sizes="480px" />}
            <span className="absolute inset-0 bg-[linear-gradient(90deg,rgba(4,8,22,.95)_0%,rgba(4,8,22,.75)_38%,rgba(4,8,22,0)_70%)] max-sm:bg-[linear-gradient(90deg,rgba(4,8,22,.95)_0%,rgba(4,8,22,.75)_50%,rgba(4,8,22,0)_85%)]" />
            <span className="relative flex h-full max-w-[60%] flex-col justify-end p-8 max-sm:max-w-[68%] max-sm:justify-center max-sm:p-5">
              <span className="w-fit rounded-md bg-[#0a72ef] px-2.5 py-1 text-[12px] font-bold uppercase tracking-wider max-sm:normal-case max-sm:tracking-normal">Oferta del día</span>
              <span className="max-sm:mt-2 max-sm:!text-[26px] mt-4 block text-[40px] font-semibold leading-[1.02] tracking-[-0.03em]">{hero.name}</span>
              <span className="mt-2 block text-[15px] text-white/75 max-sm:hidden">
                <b style={{ color: KIND_COLOR[hero.kind] }}>{hero.ability}</b>: {hero.text}
              </span>
              <span className="mt-5 flex items-center gap-3 max-sm:mt-2">
                <span className="rounded-md bg-[#0a72ef] px-2 py-0.5 text-[14px] font-bold whitespace-nowrap">−{Math.round(prices.off * 100)} %</span>
                <s className="text-[16px] text-white/45 max-sm:hidden">{hero.full}</s>
                <Price n={hero.price} size={24} />
              </span>
            </span>
          </button>
          <div className="grid gap-4 max-sm:gap-2.5">
            {deals.filter((c) => c !== hero).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setOpen(c.id)}
                className="ps-sel ps-big group relative min-h-[170px] max-sm:min-h-[120px] overflow-hidden rounded-[24px] text-left ring-1 ring-white/15"
              >
                {c.image && <Portrait src={c.image} sizes="260px" />}
                <span className="absolute inset-0 bg-[linear-gradient(90deg,rgba(4,8,22,.95)_0%,rgba(4,8,22,.6)_50%,rgba(4,8,22,0)_80%)]" />
                <span className="relative flex h-full flex-col justify-end p-5 max-sm:justify-center max-sm:p-4">
                  <span className="w-fit rounded-md bg-[#0a72ef] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider max-sm:hidden">Oferta</span>
                  <span className="mt-2 block max-sm:mt-0 max-sm:!text-[21px] text-[22px] font-semibold leading-tight">{c.name}</span>
                  <span className="mt-2 flex items-center gap-2">
                    <s className="text-[14px] text-white/45">{c.full}</s>
                    <Price n={c.price} size={18} />
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}


      {/* Sobres y ventajas */}
      <Shelf id="sobres" title="Sobres y ventajas" cols="products">
        <Item
          art={<span className="text-[64px]">🎁</span>}
          bg="linear-gradient(150deg,#2a3d8f,#1a1450)"
          title="Sobre"
          sub="Un personaje del juego. Con suerte, un Oro"
          price={prices.pack}
          coins={coins}
          pending={pending}
          onBuy={() => buy(() => vmBuyPack(), "🎁 ¡Sobre comprado!")}
        />
        <Item
          art={<span className="text-[64px]">📦</span>}
          bg="linear-gradient(150deg,#155b8f,#2b1d6e)"
          tag="Ahorra"
          title={`Lote de ${prices.big.n} sobres`}
          sub={`Te ahorras ${prices.pack * prices.big.n - prices.big.price} monedas`}
          was={prices.pack * prices.big.n}
          price={prices.big.price}
          coins={coins}
          pending={pending}
          onBuy={() => buy(() => vmBuyBundle("lote"), `📦 ¡${prices.big.n} sobres comprados!`)}
        />
        <Item
          art={<span className="text-[64px] drop-shadow-[0_0_24px_rgba(255,214,10,.8)]">✨</span>}
          bg="linear-gradient(150deg,#8a5d00,#3a2400)"
          tag="Oro seguro"
          title="Sobre dorado"
          sub="Un personaje de Oro seguro"
          price={prices.gold}
          coins={coins}
          pending={pending}
          onBuy={() => buy(() => vmBuyBundle("oro"), "✨ ¡Sobre dorado comprado!")}
        />
        <Item
          art={<span className="text-[64px]">⚔️</span>}
          bg="linear-gradient(150deg,#0f6b43,#0c2a2a)"
          title="Ataque extra"
          sub={`Un ataque más hoy · llevas ${prices.extra.bought} de ${prices.extra.max}`}
          price={prices.extra.price}
          coins={coins}
          pending={pending}
          off={prices.extra.bought >= prices.extra.max}
          onBuy={() => buy(() => vmBuyExtra(), "⚔️ ¡Tienes un ataque más hoy!")}
        />
        <Item
          art={<span className="text-[64px]">🛡️</span>}
          bg="linear-gradient(150deg,#1b4d9e,#0f1f3d)"
          title="Protector de racha"
          sub={`Si un día no juegas, tu racha sigue · tienes ${prices.protector.have} de ${prices.protector.max}`}
          price={prices.protector.price}
          coins={coins}
          pending={pending}
          off={prices.protector.have >= prices.protector.max}
          onBuy={() => buy(() => vmBuyProtector(), "🛡️ Protector guardado")}
        />
      </Shelf>

      {/* Personajes del juego, por forma */}
      {SHELVES.map((r) => {
        const list = chars.filter((c) => c.tier === r.id);
        if (!list.length) return null;
        return (
          <Shelf key={r.id} id={r.id} title={r.title} count={list.length}>
            {list.map((c) => (
              <CharTile key={c.id} c={c} off={prices.off} onOpen={() => setOpen(c.id)} />
            ))}
          </Shelf>
        );
      })}

      <p className="text-center text-[14px] text-white/45 max-sm:hidden">Cuanto más fuerte es un personaje, más vale: las ⭐ estrellas son los mejores de su forma. Tu equipo empieza con 1 hueco y se abren hasta 5. Los cromos del álbum no se venden: se consiguen acabando cursos.</p>

      {/* Ficha del producto */}
      {product &&
        createPortal(
          <div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-4 backdrop-blur-md max-sm:place-items-end max-sm:p-0" onClick={() => setOpen(null)}>
            <div
              className="max-sm:max-h-[calc(100dvh-24px)] max-sm:overflow-y-auto max-sm:overscroll-contain max-sm:rounded-b-none vm-in relative grid w-full max-w-[860px] overflow-hidden rounded-[30px] bg-[#0b1024] text-white ring-1 ring-white/15 sm:grid-cols-[1fr_1.1fr]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative aspect-[3/4] max-sm:mx-auto max-sm:mt-5 max-sm:aspect-[3/4] max-sm:w-[min(170px,26dvh)] max-sm:overflow-hidden max-sm:rounded-[20px]">
                {product.image && <Image src={product.image} alt={product.name} fill sizes="440px" unoptimized className="object-cover" style={{ objectPosition: POS }} />}
              </div>
              <div className="flex flex-col p-7 max-sm:p-4 max-sm:pb-0">
                <button type="button" onClick={() => setOpen(null)} className="max-sm:h-12 max-sm:w-12 absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[18px] hover:bg-white/20" aria-label="Cerrar">
                  ×
                </button>
                <p className="text-[13px] font-medium uppercase tracking-[.18em] max-sm:text-center max-sm:normal-case max-sm:tracking-normal" style={{ color: TIERS[product.tier].color }}>
                  {TIERS[product.tier].emoji} Personaje {TIERS[product.tier].name}
                  {product.band === "estrella" && " · ⭐ Estrella"}
                </p>
                <h2 className="max-sm:mt-1 max-sm:text-center max-sm:!text-[26px] mt-2 text-[34px] font-semibold leading-[1.05] tracking-[-0.03em]">{product.name}</h2>
                <div className="max-sm:mt-3 mt-5 rounded-[18px] bg-white/[.06] p-4 ring-1 ring-white/10">
                  <p className="text-[13px] font-bold uppercase tracking-wider max-sm:!text-[19px] max-sm:normal-case max-sm:tracking-normal" style={{ color: KIND_COLOR[product.kind] }}>
                    <span className="max-sm:hidden">{KIND_NAME[product.kind]} · </span>{product.ability}
                  </p>
                  <p className="mt-1 text-[16px] text-white/85 max-sm:leading-snug max-sm:first-letter:uppercase">{product.text}</p>
                </div>
                {product.state === "libre" && <p className="mt-4 text-[14px] text-white/60 max-sm:hidden">Equípalo en tu equipo desde Mis personajes (empiezas con 1 hueco y se abren hasta 5).</p>}
                <div className="mt-auto pt-6 max-sm:sticky max-sm:bottom-0 max-sm:bg-[#0b1024] max-sm:pb-[calc(12px+env(safe-area-inset-bottom))] max-sm:pt-3">
                  {product.state === "libre" && (
                    <>
                      <div className="mb-3 flex items-center gap-3 max-sm:justify-center">
                        {product.deal && <span className="rounded-md bg-[#0a72ef] px-2 py-0.5 text-[14px] font-bold whitespace-nowrap">−{Math.round(prices.off * 100)} %</span>}
                        {product.deal && <s className="text-[17px] text-white/45">{product.full}</s>}
                        <Price n={product.price} size={28} />
                      </div>
                      <button
                        type="button"
                        disabled={pending || coins < product.price}
                        onClick={() => buyChar(product)}
                        className="max-sm:min-h-[60px] w-full rounded-full bg-[#0a72ef] py-4 text-[17px] font-semibold transition hover:bg-[#1f84ff] disabled:opacity-40 max-sm:disabled:bg-[#2a3352] max-sm:disabled:opacity-100"
                      >
                        {coins < product.price ? `Te faltan ${product.price - coins} monedas` : "Comprar"}
                      </button>
                    </>
                  )}
                  {product.state === "tienes" && <p className="text-[15px] text-[#30d158]">✓ Ya es tuyo (equípalo en Mis personajes)</p>}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {toast && (
        <div
          role="status"
          className={`vm-in fixed inset-x-3 bottom-24 z-[90] mx-auto max-w-[520px] rounded-[20px] px-5 py-4 text-center text-[15px] font-medium shadow-2xl ring-1 backdrop-blur-xl sm:bottom-6 ${
            toast.ok ? "bg-[#0c1a12]/95 text-white ring-[#30d158]/40" : "bg-[#1a0c0c]/95 text-white ring-[#ff453a]/40"
          }`}
        >
          {toast.text}
          {toast.ok && /sobre/i.test(toast.text) && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setToast(null);
                openPack();
              }}
              className="max-sm:mx-0 max-sm:mt-3 max-sm:block max-sm:min-h-14 max-sm:w-full max-sm:!text-[19px] ml-2.5 rounded-full bg-white px-3.5 py-1 text-[13px] font-bold text-[#070a17] transition hover:bg-white/90"
            >
              Abrir ahora
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Un estante que se desliza de lado, con flechas. */
/** Cuántas tarjetas caben enteras en cada fila según el ancho de pantalla: nunca queda ninguna cortada a medias. */
const COLS = {
  chars: "auto-cols-[calc((100%-20px)/2)] sm:auto-cols-[calc((100%-40px)/3)] md:auto-cols-[calc((100%-60px)/4)] lg:auto-cols-[calc((100%-80px)/5)]",
  products: "auto-cols-[calc((100%-20px)/2)] sm:auto-cols-[calc((100%-40px)/3)] lg:auto-cols-[calc((100%-60px)/4)]",
};

function Shelf({ id, title, count, cols = "chars", children }: { id: string; title: string; count?: number; cols?: keyof typeof COLS; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Las flechas pasan una página entera (lo que se ve + el hueco), y cada tarjeta encaja al borde.
  const items = Children.toArray(children);
  const lista = (
    <div className={`grid ${cols === "products" ? "gap-2.5" : "grid-cols-2 gap-x-3 gap-y-5"}`}>
      {cols === "products" ? items : items.slice(0, 6)}
      {cols !== "products" && items.length > 6 && (
        <VerMas dark label={`Ver los ${items.length}`}>
          {items.slice(6)}
        </VerMas>
      )}
    </div>
  );
  const move = (d: number) => ref.current?.scrollBy({ left: d * (ref.current.clientWidth - 12), behavior: "smooth" });
  return (
    <section id={id} className="scroll-mt-40">
      <div className={`flex items-center justify-between gap-3 ${cols === "products" ? "" : "max-sm:hidden"}`}>
        <h2 className="text-[22px] font-semibold tracking-[-0.02em]">
          {title}
          {count !== undefined && <span className="ml-2 text-[15px] font-normal text-white/40">{count}</span>}
        </h2>
        <div className="hidden gap-2 sm:flex">
          {[-1, 1].map((d) => (
            <button key={d} type="button" onClick={() => move(d)} aria-label={d < 0 ? "Anteriores" : "Siguientes"} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[18px] transition hover:bg-white/25">
              {d < 0 ? "‹" : "›"}
            </button>
          ))}
        </div>
      </div>
      {/* Móvil: nada de lado. Los productos en lista y los personajes plegados por forma, de dos en dos */}
      <div className="sm:hidden">
        {cols === "products" ? (
          <div className="mt-3">{lista}</div>
        ) : (
          <Plegable dark icon={title.slice(0, title.indexOf(" "))} title={`Personajes ${id === "comun" ? "Normales" : `de ${title.slice(title.indexOf(" ") + 1)}`}`} note={`${items.length} para elegir`}>
            {lista}
          </Plegable>
        )}
      </div>
      <div ref={ref} className={`max-sm:hidden -mx-3 mt-2 grid snap-x snap-mandatory scroll-px-4 grid-flow-col gap-5 overflow-x-auto scroll-smooth px-4 pb-4 pt-3 [scrollbar-width:none] ${COLS[cols]}`}>
        {children}
      </div>
    </section>
  );
}

/**
 * Personaje en una tarjeta ancha: las imágenes son verticales (3:4), así que va entero en un marco vertical a la
 * derecha (nunca recortado) y, detrás, la misma imagen difuminada para que la tarjeta se llene de su color.
 */
function Portrait({ src, sizes }: { src: string; sizes: string }) {
  return (
    <>
      <Image src={src} alt="" fill sizes="200px" unoptimized aria-hidden className="scale-125 object-cover opacity-60 blur-2xl" />
      <span className="absolute inset-y-0 right-0 aspect-[3/4] h-full [mask-image:linear-gradient(90deg,transparent,#000_30%)]">
        <Image src={src} alt="" fill sizes={sizes} unoptimized className="object-contain transition duration-700 group-hover:scale-105" />
      </span>
    </>
  );
}

/** Un cromo en el estante: imagen y, debajo, nombre y precio (como en una tienda). */
function CharTile({ c, off, onOpen }: { c: ShopChar; off: number; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="ps-group group w-full min-w-0 snap-start text-left outline-none">
      <span className="ps-sel relative block aspect-[3/4] overflow-hidden rounded-[18px] bg-white/[.05] ring-1 ring-white/10">
        {c.image && (
          <Image
            src={c.image}
            alt={c.name}
            fill
            sizes="190px"
            unoptimized
            className="object-cover transition duration-500 group-hover:scale-105"
            style={{ objectPosition: POS }}
          />
        )}
        {c.band === "estrella" && <span className="absolute right-2 top-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[12px] font-bold">⭐ Estrella</span>}
        {c.deal && c.state === "libre" && <span className="absolute left-2 top-2 rounded-md bg-[#0a72ef] px-1.5 py-0.5 text-[12px] font-bold whitespace-nowrap">−{Math.round(off * 100)} %</span>}
      </span>
      <span className="mt-2.5 block truncate text-[15px] font-medium">{c.name}</span>
      <span className="block truncate text-[12.5px]" style={{ color: KIND_COLOR[c.kind] }}>
        {c.ability}
      </span>
      <span className="mt-1 flex items-center gap-2 text-[14px]">
        {c.state === "libre" ? (
          <>
            {c.deal && <s className="text-white/40">{c.full}</s>}
            <Price n={c.price} />
          </>
        ) : (
          <span className="text-white/55">Ya es tuyo</span>
        )}
      </span>
    </button>
  );
}

/** Un producto de los estantes de sobres y ventajas. */
function Item({
  art,
  bg,
  title,
  sub,
  price,
  was,
  tag,
  coins,
  pending,
  off,
  onBuy,
}: {
  art: ReactNode;
  bg: string;
  title: string;
  sub: string;
  price: number;
  was?: number;
  tag?: string;
  coins: number;
  pending: boolean;
  off?: boolean;
  onBuy: () => void;
}) {
  return (
    <div className="ps-group group w-full min-w-0 snap-start">
      {/* Móvil: una fila con lo que es, lo que cuesta y el botón */}
      <div className="rounded-[20px] bg-white/[.07] p-3.5 ring-1 ring-white/12 sm:hidden">
        <div className="flex items-center gap-3.5">
          <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-[16px] [&>span]:!text-[30px]" style={{ background: bg }} aria-hidden>
            {art}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-semibold leading-tight">{title}</span>
            <span className="mt-0.5 block text-[14px] leading-snug text-white/75">{sub}</span>
          </span>
        </div>
        <button
          type="button"
          disabled={pending || off || coins < price}
          onClick={onBuy}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0a72ef] px-4 text-[16px] font-semibold disabled:bg-white/10 disabled:text-white/75"
        >
          {off ? (
            "Hoy no puedes más"
          ) : coins < price ? (
            <>
              Vale <Price n={price} size={18} />: te faltan {(price - coins).toLocaleString("es-ES")}
            </>
          ) : (
            <>
              Comprar por <Price n={price} size={18} />
            </>
          )}
        </button>
      </div>
      <div className="max-sm:hidden ps-sel relative grid aspect-square place-items-center overflow-hidden rounded-[20px] ring-1 ring-white/10" style={{ background: bg }}>
        <span className="transition duration-500 group-hover:scale-110">{art}</span>
        {tag && <span className="absolute left-2.5 top-2.5 rounded-md bg-[#0a72ef] px-2 py-0.5 text-[12px] font-bold">{tag}</span>}
      </div>
      <p className="mt-2.5 text-[15px] font-medium max-sm:hidden">{title}</p>
      <p className="max-sm:hidden line-clamp-2 text-[12.5px] leading-snug text-white/55">{sub}</p>
      <div className="max-sm:hidden mt-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[14px]">
          {was && <s className="text-white/40">{was}</s>}
          <Price n={price} />
        </span>
        <button
          type="button"
          disabled={pending || off || coins < price}
          onClick={onBuy}
          className="rounded-full bg-[#0a72ef] px-4 py-1.5 text-[13px] font-semibold transition hover:bg-[#1f84ff] disabled:bg-white/10 disabled:text-white/40"
        >
          {off ? "Hoy no" : "Comprar"}
        </button>
      </div>
    </div>
  );
}
