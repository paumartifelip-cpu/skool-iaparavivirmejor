"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Avatar from "@/components/Avatar";
import Coin from "@/components/coins/Coin";
import RewardModal from "@/components/game/RewardModal";
import { claimGangReward, createGang, joinGang, leaveGang } from "@/lib/client-actions";
import type { PackDrop } from "@/lib/coin-actions";
import { fireworks, sounds } from "@/lib/fx";
import { GANG_EMOJIS, GANG_MAX, GANG_WEEK_PRIZE } from "@/lib/game-rules";

type Member = { id: string; name: string; avatar: string | null; lessons: number; coins: number };
type Gang = { id: string; name: string; emoji: string; owner_id: string; members: Member[]; lessons: number; goal: number; score: number };

/** Pandillas: equipos de 2 a 10, reto semanal entre todos y liga de pandillas. */
export default function GangPanel({ mine, board, claimed, myId }: { mine: Gang | null; board: Gang[]; claimed: boolean; myId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState(GANG_EMOJIS[0]);
  const [prize, setPrize] = useState<{ text: string; drops: PackDrop[] } | null>(null);

  const run = (fn: () => Promise<unknown>, after?: () => void) =>
    start(async () => {
      try {
        await fn();
        after?.();
        router.refresh();
      } catch (e) {
        alert((e as Error).message);
      }
    });

  const pos = mine ? board.findIndex((g) => g.id === mine.id) + 1 : 0;

  return (
    <section id="pandillas" className="scroll-mt-44 rounded-[28px] bg-white shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_40px_rgba(0,0,0,.05)] p-6 sm:p-8">

      {mine ? (
        <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
          <div className="rounded-2xl border border-[#d9d2ff] bg-[#faf8ff] p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-[32px] shadow">{mine.emoji}</span>
                <div>
                  <b className="text-[19px]">{mine.name}</b>
                  <p className="text-[13px] text-mute">
                    {mine.members.length} de {GANG_MAX} miembros{pos ? ` · ${pos}º en la liga de pandillas` : ""}
                  </p>
                </div>
              </div>
              <button
                onClick={() => confirm("¿Seguro que quieres salir de la pandilla?") && run(() => leaveGang())}
                disabled={pending}
                className="text-[13px] text-mute hover:text-[#e03131] hover:underline"
              >
                Salir
              </button>
            </div>

            <div className="mt-5">
              <div className="flex items-baseline justify-between text-[14px]">
                <b>🎯 Reto de la semana: {mine.goal} lecciones entre todos</b>
                <span className="font-bold">
                  {Math.min(mine.lessons, mine.goal)}/{mine.goal}
                </span>
              </div>
              <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-white">
                <div className="h-full rounded-full bg-ink" style={{ width: `${Math.min(100, (mine.lessons / mine.goal) * 100)}%` }} />
              </div>
              <p className="mt-1.5 text-[13px] text-ink-2">
                {mine.lessons >= mine.goal
                  ? claimed
                    ? "✓ ¡Reto conseguido! Ya has recogido tu sobre."
                    : "¡Reto conseguido! Recoge tu sobre."
                  : `Si lo conseguís, cada uno se lleva un sobre. Faltan ${mine.goal - mine.lessons} lecciones.`}
              </p>
              {mine.lessons >= mine.goal && !claimed && (
                <button
                  onClick={() =>
                    run(
                      async () => {
                        const r = await claimGangReward();
                        sounds.fanfare();
                        fireworks(4);
                        setPrize(r);
                      },
                    )
                  }
                  disabled={pending}
                  className="cr-pulse mt-2 rounded-full bg-[#ffcd2e] px-4 py-2 text-[14px] font-extrabold text-[#1b1240]"
                >
                  🎴 Recoger mi sobre
                </button>
              )}
            </div>

            <ul className="mt-5 space-y-1.5">
              {mine.members.map((m) => (
                <li key={m.id} className={`flex items-center gap-3 rounded-xl px-2 py-1.5 ${m.id === myId ? "bg-white" : ""}`}>
                  <Avatar user={m} size={30} />
                  <span className="flex-1 truncate text-[14px] font-semibold">
                    {m.name}
                    {m.id === mine.owner_id && <span className="ml-1 text-[12px] text-mute">(fundador)</span>}
                  </span>
                  <span className="text-[13px] text-ink-2">📘 {m.lessons}</span>
                  <span className="w-14 text-right text-[13px] font-bold">
                    {m.coins} <Coin size={11} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <League board={board} mine={mine.id} />
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-line p-5">
            <b className="text-[16px]">Crea tu pandilla</b>
            <p className="text-[13px] text-mute">Luego invita a tus compañeros a unirse desde esta página.</p>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={30}
              placeholder="Nombre de la pandilla"
              className="mt-3 w-full rounded-xl border border-line px-3 py-2 text-[15px] outline-none focus:border-[#6d4aff]"
            />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {GANG_EMOJIS.map((e) => (
                <button
                  key={e}
                  onClick={() => setEmoji(e)}
                  className={`grid h-9 w-9 place-items-center rounded-xl text-[20px] ${emoji === e ? "bg-[#ece6ff] ring-2 ring-[#6d4aff]" : "bg-page"}`}
                >
                  {e}
                </button>
              ))}
            </div>
            <button
              onClick={() => run(() => createGang({ name, emoji }), () => fireworks(3))}
              disabled={pending || name.trim().length < 3}
              className="mt-4 rounded-full bg-ink px-5 py-2 text-[14px] font-medium text-white hover:bg-black disabled:opacity-40"
            >
              {emoji} Crear pandilla
            </button>
          </div>
          <div className="rounded-2xl border border-line p-5">
            <b className="text-[16px]">O únete a una</b>
            {board.length === 0 ? (
              <p className="mt-2 text-[14px] text-mute">Todavía no hay ninguna pandilla. ¡Crea la primera!</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {board.map((g) => (
                  <li key={g.id} className="flex items-center gap-3">
                    <span className="text-[24px]">{g.emoji}</span>
                    <span className="flex-1 truncate">
                      <b className="text-[14px]">{g.name}</b>
                      <span className="block text-[12px] text-mute">
                        {g.members.length}/{GANG_MAX} miembros · reto {Math.min(g.lessons, g.goal)}/{g.goal}
                      </span>
                    </span>
                    <button
                      onClick={() => run(() => joinGang(g.id), () => fireworks(2))}
                      disabled={pending || g.members.length >= GANG_MAX}
                      className="rounded-full bg-page px-3.5 py-1 text-[13px] font-medium text-ink hover:bg-[#e8e8ed] disabled:opacity-40"
                    >
                      {g.members.length >= GANG_MAX ? "Llena" : "Unirme"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      {prize && <RewardModal title="🎯 ¡Reto de pandilla!" text={prize.text} drops={prize.drops} onClose={() => setPrize(null)} />}
    </section>
  );
}

function League({ board, mine }: { board: Gang[]; mine: string }) {
  return (
    <div>
      <b className="text-[16px]">⚔️ Liga de pandillas</b>
      <p className="text-[13px] text-mute">
        Gana la pandilla con más monedas ganadas por miembro esta semana. Premio: {GANG_WEEK_PRIZE} <Coin size={11} /> para cada uno.
      </p>
      <ol className="mt-3 space-y-1.5">
        {board.map((g, i) => (
          <li key={g.id} className={`flex items-center gap-3 rounded-xl px-2 py-1.5 ${g.id === mine ? "bg-[#f6f3ff]" : ""}`}>
            <span className="w-6 text-center text-[14px] font-bold text-mute">{i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span>
            <span className="text-[20px]">{g.emoji}</span>
            <span className="flex-1 truncate text-[14px] font-semibold">{g.name}</span>
            <b className="text-[13px]">
              {g.score} <Coin size={11} /> /persona
            </b>
          </li>
        ))}
      </ol>
      {board.length < 2 && <p className="mt-2 text-[13px] text-mute">La liga empieza cuando haya al menos 2 pandillas.</p>}
    </div>
  );
}
