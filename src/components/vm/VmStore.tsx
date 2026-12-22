"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Coin from "@/components/rewards/coins/Coin";
import Bola, { type BolaName } from "@/components/ui/Bola";
import { OBJ } from "@/components/game/objetos";
import SubHead from "@/components/ui/SubHead";
import Go from "@/components/ui/Go";
import { useSub } from "@/components/ui/use-sub";
import { vmBuyBundle, vmBuyCharacter, vmBuyExtra, vmBuyPack, vmBuyProtector, vmOpenPack } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { shieldTaps } from "@/lib/core/tap-shield";
import { KIND_COLOR, KIND_NAME, TIERS, type Tier } from "@/lib/game/vm-rules";
import type { ShopChar } from "@/lib/game/vm-cards";
import VmPackReveal, { type Drop } from "./VmPackReveal";
import VmBuyReveal, { prepareReveal, type RevealArt } from "./VmBuyReveal";

type Prices = {
  pack: number;
  big: { n: number; price: number };
  gold: number;
  extra: { price: number; bought: number; max: number };
  protector: { price: number; have: number; max: number };
  off: number;
};

// Estanterías por forma: Normal, Plata y Oro (Oro es la mejor)
const SHELVES: { id: Tier; emoji: string; title: string }[] = [
  { id: "comun", emoji: "⚪", title: "Normales" },
  { id: "plata", emoji: "🥈", title: "Plata" },
  { id: "oro", emoji: "🥇", title: "Oro" },
];
const POS = "50% 12%"; // las caras están arriba: que no se corten las cabezas

/** Precio con la moneda de oro de la escuela. */
function Price({ n, size = 15, className = "" }: { n: number; size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 font-semibold tabular-nums ${className}`} style={{ fontSize: size }}>
      <Coin size={size + 1} className="max-sm:hidden" />
      {/* Móvil: la moneda nueva, solo la moneda (sin la bola de pelo) */}
      <Bola name={OBJ.monedas} size={Math.max(28, size + 8)} className="-my-1.5 -mr-0.5 sm:hidden" />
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
  // Móvil: la ficha de un sobre o ventaja (en la fila solo se ve qué es y lo que cuesta)
  const [sheet, setSheet] = useState<ItemInfo | null>(null);
  // El personaje que acabas de comprar (su gran presentación)
  const [won, setWon] = useState<{ char: ShopChar; art: RevealArt } | null>(null);
  // Un doble toque en «Comprar» no lanza dos compras (el botón tarda un instante en desactivarse)
  const buying = useRef(false);
  const deals = chars.filter((c) => c.deal);
  const hero = [...deals].sort((a, b) => b.full - a.full)[0];
  const product = open ? chars.find((c) => c.id === open) : null;
  // Móvil: arriba lo principal (tus sobres y la oferta del día); lo demás, en filas que abren su propia pantalla (?ver=…)
  const [ver, openVer, closeVer] = useSub("ver");
  const tiers = SHELVES.map((r) => ({ ...r, list: chars.filter((c) => c.tier === r.id) })).filter((r) => r.list.length);
  const subs = [{ id: "ventajas", title: "Sobres y ventajas", line: "Sobres, ataque extra y protector", art: OBJ.lote }, ...tiers.map((r) => ({ id: r.id as string, title: r.id === "comun" ? "Personajes normales" : `Personajes de ${r.title}`, line: `${r.list.length} personajes`, art: r.id === "oro" ? OBJ.sobreOro : OBJ.sobre }))];
  const sub = subs.find((x) => x.id === ver);
  // Ordenador (data-pc): como en el móvil, cada estante solo sale en su pantalla
  const phone = (id: string) => (sub ? (sub.id === id ? "" : "max-sm:hidden pc-hide") : "max-sm:hidden pc-hide");

  function openPack() {
    setToast(null);
    start(async () => {
      try {
        const r = await vmOpenPack();
        // Un doble toque en «Abrir» no se salta el sobre que aparece
        shieldTaps();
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
        // La ficha se cierra: el segundo toque de un doble toque no cae en la barra de abajo (se iba al juego sin ver «¡Comprado!»)
        shieldTaps();
        setOpen(null);
        setSheet(null);
        router.refresh();
      } catch (e) {
        sounds.wrong();
        setToast({ ok: false, text: (e as Error).message });
      }
    });
  }
  /** Comprar un personaje: en vez de un aviso, su presentación a lo grande (VmBuyReveal). */
  function buyChar(c: ShopChar) {
    if (buying.current) return;
    buying.current = true;
    setToast(null);
    // La imagen se prepara (recortada de su fondo) mientras el servidor contesta
    const art = prepareReveal(c.image);
    start(async () => {
      try {
        await vmBuyCharacter(c.id, c.price);
        shieldTaps();
        setOpen(null);
        const ready = await Promise.race([art, new Promise<RevealArt>((res) => setTimeout(() => res({ src: c.image, cut: false, colors: [] }), 900))]);
        setWon({ char: c, art: ready });
        router.refresh();
      } catch (e) {
        sounds.wrong();
        setToast({ ok: false, text: (e as Error).message });
        router.refresh(); // si ha cambiado la oferta, que se vea el precio de ahora
      } finally {
        buying.current = false;
      }
    });
  }

  return (
    <div className={`space-y-12 max-sm:space-y-7 ${sub ? "" : "pc-store"}`}>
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

      {won && (
        <VmBuyReveal
          char={won.char}
          art={won.art}
          onTeam={() => {
            setWon(null);
            router.push("/juego/personajes");
          }}
          onClose={() => setWon(null)}
        />
      )}

      {/* Barra de la tienda: secciones y saldo */}
      <div className="pc-hide max-sm:hidden sticky top-[110px] z-30 -mx-3 flex items-center gap-2 rounded-full px-3 py-2 backdrop-blur-xl [background:rgba(8,12,24,.75)]">
        <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {[
            ...(packs > 0 ? [["#tus-sobres", `Tus sobres (${packs})`]] : []),
            ["#destacado", "Destacado"],
            ["#sobres", "Sobres y ventajas"],
            ...SHELVES.filter((b) => chars.some((c) => c.tier === b.id)).map((b) => [`#${b.id}`, b.title]),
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

      {sub && <SubHead dark back="Tienda" title={sub.title} sub={sub.id === "ventajas" ? undefined : sub.line} onBack={closeVer} />}

      {/* Tus sobres por abrir (siempre arriba cuando tienes alguno) */}
      {packs > 0 && (
        <section id="tus-sobres" className={`pc-store-r scroll-mt-40 ${sub ? "max-sm:hidden" : ""}`}>
          <button
            type="button"
            onClick={openPack}
            disabled={pending}
            className="flex w-full items-center justify-between gap-4 rounded-[26px] max-sm:gap-3 max-sm:rounded-[28px] max-sm:!bg-none max-sm:bg-white/[.08] max-sm:p-3 max-sm:pl-2 max-sm:ring-0 bg-[linear-gradient(120deg,#1b2a55,#3b1d6e)] p-6 text-left ring-1 ring-white/15 transition enabled:hover:scale-[1.01] enabled:hover:shadow-[0_0_50px_-10px_rgba(123,47,247,.7)] disabled:opacity-70"
          >
            <Bola name={OBJ.sobre} size={56} className="sm:hidden" />
            <span className="max-sm:min-w-0 max-sm:flex-1">
              <span className="block text-[22px] font-semibold max-sm:!text-[17px] max-sm:font-bold">
                <span className="max-sm:hidden">{packs === 1 ? "Tienes 1 sobre por abrir" : `Tienes ${packs} sobres por abrir`}</span>
                <span className="sm:hidden">{packs === 1 ? "1 sobre por abrir" : `${packs} sobres por abrir`}</span>
              </span>
              <span className="mt-1 block text-[15px] text-white/65 max-sm:hidden">
                Cada sobre trae un personaje del juego. Si ya lo tienes, va a tu montón de repetidas para Puzles.
              </span>
            </span>
            <span className="shrink-0 rounded-full vm-white px-6 py-3 text-[16px] font-semibold max-sm:min-h-[54px] max-sm:content-center max-sm:!bg-[#2f7bff] max-sm:px-6 max-sm:!text-[18px] max-sm:font-extrabold max-sm:!text-white max-sm:!shadow-none">Abrir</span>
          </button>
        </section>
      )}

      {/* Destacado: una sola oferta del día (Pau, 17-12-2026: «solo debería estar una, no tres») */}
      {/* Móvil (maqueta B · Switch): un solo bloque verde con la oferta del día y un botón blanco liso */}
      {hero && !sub && (
        <section className="pc-store-hero sm:hidden">
          <div className="rounded-[28px] px-5 pb-[22px] pt-[18px] text-center text-white" style={{ background: "#3fb489" }}>
            <span className="inline-block rounded-[12px] px-3 py-[5px] text-[14px] font-extrabold tracking-[.05em] max-sm:!text-[14px]" style={{ background: "#fff", color: "#0c7a4f" }}>
              OFERTA DEL DÍA
            </span>
            <button type="button" onClick={() => setOpen(hero.id)} className="relative mx-auto mt-3 block aspect-[3/4] w-[min(150px,19dvh)] overflow-hidden rounded-[22px]" aria-label={`Ver ${hero.name}`}>
              {hero.image && <Image src={hero.image} alt="" fill sizes="200px" unoptimized className="object-cover" style={{ objectPosition: POS }} />}
              <span className="absolute left-2 top-2 rounded-[10px] px-2 py-0.5 text-[14px] font-extrabold" style={{ background: "#fff", color: "#0c7a4f" }}>
                −{Math.round(prices.off * 100)} %
              </span>
            </button>
            <h2 className="mt-3 text-[27px] font-extrabold leading-tight">{hero.name}</h2>
            <p className="mx-auto mt-1 line-clamp-2 max-w-[300px] text-[17px] leading-snug" style={{ color: "rgba(255,255,255,.92)" }}>
              {hero.ability}: {hero.text}
            </p>
            {hero.state === "libre" ? (
              <button
                type="button"
                onClick={() => setOpen(hero.id)}
                className="mt-4 flex h-[54px] w-full items-center justify-center gap-1.5 rounded-full text-[18px] font-extrabold"
                style={{ background: "#fff", color: "#0c7a4f" }}
              >
                Comprar por <Bola name={OBJ.monedas} size={30} /> {hero.price.toLocaleString("es-ES")}
              </button>
            ) : (
              <p className="mt-4 flex h-[54px] items-center justify-center rounded-full text-[17px] font-bold" style={{ background: "rgba(255,255,255,.2)" }}>
                Ya es tuyo
              </p>
            )}
          </div>
          <p className="mt-3 text-center text-[16px] text-white/60">Mañana, otra oferta</p>
        </section>
      )}

      {/* Móvil: el resto de la tienda, una fila por estante; cada una abre su pantalla */}
      {!sub && (
        <ul className="pc-store-r overflow-hidden rounded-[28px] bg-white/[.08] sm:hidden">
          {subs.map((x, i) => (
            <li key={x.id} className={i > 0 ? "border-t border-white/[.08]" : ""}>
              <button type="button" onClick={() => openVer(x.id)} className="flex min-h-[72px] w-full items-center gap-3 py-2 pl-3 pr-3.5 text-left active:bg-white/[.05]">
                <Bola name={x.art} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[18px] font-bold leading-snug">{x.title}</span>
                  <span className="block truncate text-[15px] text-white/60">{x.line}</span>
                </span>
                <Go />
              </button>
            </li>
          ))}
        </ul>
      )}
      {hero && (
        <section id="destacado" className="pc-hide max-sm:hidden scroll-mt-40 grid gap-4 max-sm:gap-2.5">
          <button
            type="button"
            onClick={() => setOpen(hero.id)}
            className="ps-sel ps-big group relative min-h-[360px] overflow-hidden rounded-[28px] max-sm:min-h-[170px] max-sm:rounded-[18px] max-sm:ring-0 text-left ring-1 ring-white/15"
          >
            {hero.image && <Portrait src={hero.image} sizes="480px" />}
            <span className="absolute inset-0 bg-[linear-gradient(90deg,rgba(4,8,22,.95)_0%,rgba(4,8,22,.75)_38%,rgba(4,8,22,0)_70%)] max-sm:bg-[linear-gradient(90deg,rgba(4,8,22,.95)_0%,rgba(4,8,22,.75)_50%,rgba(4,8,22,0)_85%)]" />
            <span className="relative flex h-full max-w-[60%] flex-col justify-end p-8 max-sm:max-w-[68%] max-sm:justify-center max-sm:p-5">
              <span className="w-fit rounded-md bg-[#0a72ef] px-2.5 py-1 text-[12px] font-bold uppercase tracking-wider max-sm:bg-transparent max-sm:p-0 max-sm:text-[14px] max-sm:font-normal max-sm:normal-case max-sm:tracking-normal max-sm:text-white/60">Oferta del día</span>
              <span className="max-sm:mt-1 max-sm:!text-[21px] max-sm:font-medium mt-4 block text-[40px] font-semibold leading-[1.02] tracking-[-0.03em]">{hero.name}</span>
              <span className="mt-2 block text-[15px] text-white/75 max-sm:hidden">
                <b style={{ color: KIND_COLOR[hero.kind] }}>{hero.ability}</b>: {hero.text}
              </span>
              <span className="mt-5 flex items-center gap-3 max-sm:mt-2">
                <span className="rounded-md bg-[#0a72ef] px-2 py-0.5 text-[14px] font-bold whitespace-nowrap">−{Math.round(prices.off * 100)} %</span>
                <s className="text-[16px] text-white/45 max-sm:hidden">{hero.full}</s>
                <Price n={hero.price} size={24} className="max-sm:!text-[17px]" />
              </span>
            </span>
          </button>
        </section>
      )}


      {/* Sobres y ventajas */}
      <Shelf id="sobres" title="Sobres y ventajas" cols="products" className={phone("ventajas")}>
        <Item
          art={<Bola name={OBJ.sobre} size={112} />}
          icon={OBJ.sobre}
          bg="linear-gradient(150deg,#2a3d8f,#1a1450)"
          title="Sobre"
          sub="Un personaje del juego. Con suerte, un Oro"
          price={prices.pack}
          coins={coins}
          pending={pending}
          onOpen={setSheet}
          onBuy={() => buy(() => vmBuyPack(), "¡Sobre comprado!")}
        />
        <Item
          art={<Bola name={OBJ.lote} size={112} />}
          icon={OBJ.lote}
          bg="linear-gradient(150deg,#155b8f,#2b1d6e)"
          tag="Ahorra"
          title={`Lote de ${prices.big.n} sobres`}
          sub={`Te ahorras ${prices.pack * prices.big.n - prices.big.price} monedas`}
          was={prices.pack * prices.big.n}
          price={prices.big.price}
          coins={coins}
          pending={pending}
          onOpen={setSheet}
          onBuy={() => buy(() => vmBuyBundle("lote"), `¡${prices.big.n} sobres comprados!`)}
        />
        <Item
          art={<Bola name={OBJ.sobreOro} size={112} />}
          icon={OBJ.sobreOro}
          bg="linear-gradient(150deg,#8a5d00,#3a2400)"
          tag="Oro seguro"
          title="Sobre dorado"
          sub="Un personaje de Oro seguro"
          price={prices.gold}
          coins={coins}
          pending={pending}
          onOpen={setSheet}
          onBuy={() => buy(() => vmBuyBundle("oro"), "¡Sobre dorado comprado!")}
        />
        <Item
          art={<Bola name={OBJ.ataque} size={112} />}
          icon={OBJ.ataque}
          bg="linear-gradient(150deg,#0f6b43,#0c2a2a)"
          title="Ataque extra"
          sub={`Un ataque más hoy · llevas ${prices.extra.bought} de ${prices.extra.max}`}
          price={prices.extra.price}
          coins={coins}
          pending={pending}
          onOpen={setSheet}
          off={prices.extra.bought >= prices.extra.max}
          onBuy={() => buy(() => vmBuyExtra(), "¡Tienes un ataque más hoy!")}
        />
        <Item
          art={<Bola name={OBJ.escudo} size={112} />}
          icon={OBJ.escudo}
          bg="linear-gradient(150deg,#1b4d9e,#0f1f3d)"
          title="Protector de racha"
          sub={`Si un día no juegas, tu racha sigue · tienes ${prices.protector.have} de ${prices.protector.max}`}
          price={prices.protector.price}
          coins={coins}
          pending={pending}
          onOpen={setSheet}
          off={prices.protector.have >= prices.protector.max}
          onBuy={() => buy(() => vmBuyProtector(), "Protector guardado")}
        />
      </Shelf>

      {/* Personajes del juego, por forma */}
      {tiers.map((r) => {
        const list = r.list;
        return (
          <Shelf key={r.id} id={r.id} title={r.title} count={list.length} className={phone(r.id)}>
            {list.map((c) => (
              <CharTile key={c.id} c={c} off={prices.off} onOpen={() => setOpen(c.id)} />
            ))}
          </Shelf>
        );
      })}

      <p className="pc-hide text-center text-[14px] text-white/45 max-sm:hidden">Cuanto más fuerte es un personaje, más vale: las estrellas son los mejores de su forma. Tu equipo empieza con 1 hueco y se abren hasta 5. Los cromos del álbum no se venden: se consiguen acabando cursos.</p>

      {/* Ficha del producto */}
      {product &&
        createPortal(
          <div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-4 backdrop-blur-md max-sm:place-items-end max-sm:backdrop-blur-none max-sm:bg-black/80 max-sm:p-0" onClick={() => setOpen(null)}>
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
                  Personaje {TIERS[product.tier].name}
                  {product.band === "estrella" && " · Estrella"}
                </p>
                <h2 className="max-sm:mt-1 max-sm:text-center max-sm:!text-[23px] mt-2 text-[34px] font-semibold leading-[1.05] tracking-[-0.03em]">{product.name}</h2>
                <div className="max-sm:mt-3 mt-5 rounded-[18px] bg-white/[.06] p-4 ring-1 ring-white/10">
                  <p className="text-[13px] font-bold uppercase tracking-wider max-sm:!text-[17px] max-sm:normal-case max-sm:tracking-normal" style={{ color: KIND_COLOR[product.kind] }}>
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
                        className="max-sm:min-h-[52px] w-full rounded-full bg-[#0a72ef] py-4 text-[17px] font-semibold transition hover:bg-[#1f84ff] disabled:opacity-40 max-sm:disabled:bg-[#2a3352] max-sm:disabled:opacity-100"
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

      {/* Móvil: ficha de un sobre o ventaja, con su único botón */}
      {sheet &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-end bg-black/80 sm:hidden" onClick={() => setSheet(null)}>
            <div className="vm-in relative w-full rounded-t-[24px] bg-[#0b1024] px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-6 text-white" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => setSheet(null)} className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-[20px]" aria-label="Cerrar">
                ×
              </button>
              <Bola name={sheet.icon} size={96} className="mx-auto block" />
              <h2 className="mt-4 text-center text-[22px] font-medium leading-tight">{sheet.title}</h2>
              <p className="mt-1 text-center text-[16px] leading-snug text-white/70">{sheet.sub}</p>
              <p className="mt-4 flex items-center justify-center gap-2">
                {sheet.was && <s className="text-[16px] text-white/40">{sheet.was}</s>}
                <Price n={sheet.price} size={20} />
              </p>
              <button
                type="button"
                disabled={pending || sheet.off || coins < sheet.price}
                onClick={sheet.onBuy}
                className="mt-4 min-h-[54px] w-full rounded-full bg-[#2f7bff] text-[18px] font-extrabold disabled:bg-white/10 disabled:text-white/70"
              >
                {sheet.off ? "Hoy no puedes más" : coins < sheet.price ? `Te faltan ${(sheet.price - coins).toLocaleString("es-ES")} monedas` : "Comprar"}
              </button>
            </div>
          </div>,
          document.body,
        )}

      {toast && (
        <div
          role="status"
          className={`vm-in fixed inset-x-3 bottom-24 z-[90] mx-auto max-w-[520px] rounded-[20px] px-5 py-4 text-center text-[15px] font-medium shadow-2xl ring-1 backdrop-blur-xl max-sm:backdrop-blur-none sm:bottom-6 ${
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
              className="max-sm:mx-0 max-sm:mt-3 max-sm:block max-sm:min-h-12 max-sm:w-full max-sm:!text-[17px] ml-2.5 rounded-full bg-white px-3.5 py-1 text-[13px] font-bold text-[#070a17] transition hover:bg-white/90"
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

/** Móvil: sobres y ventajas, filas una debajo de otra; personajes, 2 enteros por fila (nunca cortados por el borde). */
const PHONE_COLS = {
  // (solo se ven en su propia pantalla: dos por fila, hacia abajo)
  chars: "max-sm:grid-flow-row max-sm:auto-cols-auto max-sm:grid-cols-2 max-sm:gap-y-5 max-sm:overflow-visible",
  products: "max-sm:grid-flow-row max-sm:auto-cols-auto max-sm:grid-cols-1 max-sm:gap-2 max-sm:overflow-visible",
};

function Shelf({ id, title, count, cols = "chars", className = "", children }: { id: string; emoji?: string; title: string; count?: number; cols?: keyof typeof COLS; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Las flechas pasan una página entera (lo que se ve + el hueco), y cada tarjeta encaja al borde.
  const move = (d: number) => ref.current?.scrollBy({ left: d * (ref.current.clientWidth - 12), behavior: "smooth" });
  return (
    <section id={id} className={`scroll-mt-40 ${className}`}>
      {/* En el móvil el título ya lo pone la pantalla de dentro (SubHead) */}
      <div className="flex items-center justify-between gap-3 max-sm:hidden">
        {/* Título fino y sin emoji (como la app de PlayStation) */}
        <h2 className="text-[22px] font-semibold tracking-[-0.02em] max-sm:!text-[20px] max-sm:font-extrabold max-sm:tracking-normal">
          {title}
          {count !== undefined && <span className="ml-2 text-[15px] font-normal text-white/40 max-sm:hidden">{count}</span>}
        </h2>
        <div className="hidden gap-2 sm:flex">
          {[-1, 1].map((d) => (
            <button key={d} type="button" onClick={() => move(d)} aria-label={d < 0 ? "Anteriores" : "Siguientes"} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[18px] transition hover:bg-white/25">
              {d < 0 ? "‹" : "›"}
            </button>
          ))}
        </div>
      </div>
      {/* En el móvil, la misma fila que se desliza de lado (asomando la siguiente para que se note) */}
      <div
        ref={ref}
        className={`-mx-3 mt-2 grid snap-x snap-mandatory scroll-px-4 grid-flow-col gap-5 overflow-x-auto scroll-smooth px-4 pb-4 pt-3 [scrollbar-width:none] max-sm:mx-0 max-sm:gap-3 max-sm:overscroll-x-contain max-sm:px-0 max-sm:scroll-px-0 max-sm:pb-2 max-sm:pt-2 max-sm:scroll-auto ${COLS[cols]} ${PHONE_COLS[cols]}`}
      >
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
      <Image src={src} alt="" fill sizes="200px" unoptimized aria-hidden className="scale-125 object-cover opacity-60 blur-2xl max-sm:hidden" />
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
      <span className="ps-sel relative block aspect-[3/4] overflow-hidden rounded-[18px] max-sm:rounded-[20px] max-sm:ring-0 bg-white/[.05] ring-1 ring-white/10">
        {c.image && (
          <Image
            src={c.image}
            alt={c.name}
            fill
            sizes="190px"
            unoptimized
            loading="lazy"
            className="object-cover transition duration-500 group-hover:scale-105"
            style={{ objectPosition: POS }}
          />
        )}
        {c.band === "estrella" && <span className="absolute right-2 top-2 max-sm:hidden rounded-md bg-black/60 px-1.5 py-0.5 text-[12px] font-bold">Estrella</span>}
        {c.deal && c.state === "libre" && <span className="absolute left-2 top-2 rounded-md bg-[#0a72ef] px-1.5 py-0.5 text-[12px] font-bold whitespace-nowrap">−{Math.round(off * 100)} %</span>}
      </span>
      <span className="mt-2.5 block truncate text-[15px] font-medium max-sm:mt-2 max-sm:!text-[16px] max-sm:font-normal">{c.name}</span>
      <span className="block truncate text-[12.5px] max-sm:!text-[14px]" style={{ color: KIND_COLOR[c.kind] }}>
        {c.ability}
      </span>
      <span className="mt-1 flex items-center gap-2 text-[14px] max-sm:mt-0.5 max-sm:!text-[15px]">
        {c.state === "libre" ? (
          <>
            {c.deal && <s className="text-white/40">{c.full}</s>}
            <Price n={c.price} className="max-sm:!text-[15px]" />
          </>
        ) : (
          <span className="text-white/55">Ya es tuyo</span>
        )}
      </span>
    </button>
  );
}

type ItemInfo = { art: ReactNode; icon: BolaName; bg: string; title: string; sub: string; price: number; was?: number; off?: boolean; onBuy: () => void };

/** Un producto de los estantes de sobres y ventajas. */
function Item({
  art,
  icon,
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
  onOpen,
}: ItemInfo & {
  tag?: string;
  coins: number;
  pending: boolean;
  /** Móvil: al tocar la tarjeta se abre su ficha (con el botón de comprar) */
  onOpen: (it: ItemInfo) => void;
}) {
  return (
    <div className="ps-group group w-full min-w-0 snap-start">
      {/* Móvil: una fila limpia (su objeto, lo que es y lo que cuesta); al tocarla, su ficha con el botón */}
      <button type="button" onClick={() => onOpen({ art, icon, bg, title, sub, price, was, off, onBuy })} className="flex w-full items-center gap-3 rounded-[24px] bg-white/[.08] py-2.5 pl-2 pr-4 text-left sm:hidden">
        <Bola name={icon} size={56} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-bold leading-tight">{title}</span>
          <span className="mt-0.5 block truncate text-[15px] text-white/60 max-sm:!text-[15px]">{sub}</span>
        </span>
        <span className="shrink-0 text-[16px]">{off ? <span className="text-white/55">Hoy no</span> : <Price n={price} size={16} />}</span>
      </button>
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
