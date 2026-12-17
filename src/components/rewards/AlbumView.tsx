"use client";

import Bola from "@/components/ui/Bola";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { awardCard, vmClaimAlbum } from "@/lib/core/client-actions";
import { albumCoins } from "@/lib/game/vm-rules";
import { coinFly, haptic, sounds } from "@/lib/core/fx";
import AlbumVitrina from "@/components/rewards/AlbumVitrina";
import Cromo from "@/components/rewards/Cromo";
import Modal, { btnPrimary, inputCls } from "@/components/ui/Modal";
import ShareButtons from "@/components/ui/ShareButtons";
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

type AlbumCoins = { cards: number; perDay: number; iman: number; days: number; coins: number };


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
        coinFly(null, r.coins);
        setJustClaimed(r.coins);
        setClaimMsg(`¡Has recogido +${r.coins} monedas!`);
        router.refresh();
      } catch (e) {
        setClaimMsg((e as Error).message);
      }
    });
  }
  const [open, setOpen] = useState<AlbumItem | null>(null);

  // La vitrina (propuesta C, elegida por Pau el 17-12-2026)
  return (
    <div className="game-light">
      <PsSounds />
      <AlbumVitrina
        cards={cards}
        isMe={isMe}
        isAdmin={isAdmin}
        ownerName={ownerName}
        onOpen={setOpen}
        crew={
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
        }
      />
      {open && <CardModal card={open} isMe={isMe} isAdmin={isAdmin} balance={balance} ownerName={ownerName} baseUrl={baseUrl} onClose={() => setOpen(null)} />}
    </div>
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
              Cromo del álbum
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
                      <Link href={`/classroom/${card.course_id}`} className="max-sm:flex max-sm:min-h-12 max-sm:items-center max-sm:justify-center max-sm:rounded-full max-sm:bg-ink max-sm:text-white max-sm:no-underline mt-3 inline-block font-medium underline">
                        Ir al curso →
                      </Link>
                    </div>
                  )}
                  {card.course_id && card.earned && (
                    <Link
                      href={`/certificado/${card.unlocked_id}`}
                      className={`${btnPrimary} text-center max-sm:flex max-sm:min-h-12 max-sm:items-center max-sm:justify-center`}
                    >
                      Ver mi certificado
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
                className="max-sm:flex max-sm:min-h-12 max-sm:items-center max-sm:justify-center max-sm:rounded-full max-sm:bg-ink max-sm:text-white max-sm:no-underline mt-4 inline-block font-medium underline"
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
      <p className="text-[13px] font-bold uppercase tracking-wider text-[#b8740b] max-sm:normal-case max-sm:tracking-normal"><Bola name="o-monedas" size={22} className="-my-1 mr-1 align-middle" />Da {base} {base === 1 ? "moneda" : "monedas"} al día</p>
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
