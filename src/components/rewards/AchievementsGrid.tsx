import { FILA, FILA_ITEM } from "@/components/game/fila";
import Coin from "@/components/rewards/coins/Coin";
import { ACHIEVEMENTS, giftText, type Stats } from "@/lib/rewards/achievements";
import { formatDate } from "@/lib/core/site";
import { TIER } from "@/lib/rewards/tiers";
import { EmojiIcon } from "@/components/ui/EmojiText";

/**
 * Las medallas, en claro: primero las que tienes, luego las que te faltan (las más cerca de conseguir antes)
 * y al final los secretos. Colores en «style» para que el tema oscuro del juego no los apague.
 */
export default function AchievementsGrid({ stats, earned }: { stats: Stats; earned: Map<string, string> }) {
  const got = ACHIEVEMENTS.filter((a) => earned.has(a.code));
  const todo = ACHIEVEMENTS.filter((a) => !earned.has(a.code) && !a.secret)
    .map((a) => {
      const [cur, goal] = a.progress(stats);
      return { a, cur, goal, pct: Math.min(100, (cur / goal) * 100) };
    })
    .sort((x, y) => y.pct - x.pct);
  const secrets = ACHIEVEMENTS.filter((a) => a.secret && !earned.has(a.code));

  return (
    <div className="space-y-8 max-sm:mt-2 max-sm:space-y-6">
      {todo.length > 0 && (
        <div>
          <h3 className="mb-3 text-[18px] font-black max-sm:!text-[17px] max-sm:font-normal"><span className="max-sm:hidden">A por ellas · {todo.length}</span><span className="sm:hidden">Te faltan {todo.length}</span></h3>
          <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 ${FILA}`}>
            {/* En el móvil, una fila que se desliza de lado: primero las más cerca de conseguir */}
            {todo.map(({ a, cur, goal, pct }) => (
              <div key={a.code} className={`${FILA_ITEM} max-sm:w-[42%] max-sm:rounded-[16px] max-sm:p-3 flex flex-col items-center rounded-[20px] p-4 text-center ring-1 ring-black/10`} style={{ background: "#fff" }}>
                <div className="grid h-14 w-14 max-sm:h-11 max-sm:w-11 max-sm:text-[22px] place-items-center rounded-full text-[28px] opacity-50 grayscale" style={{ background: "#eef1f5" }}>
                  <EmojiIcon emoji={a.emoji} size={40} fallback="logros" className="max-sm:!h-8 max-sm:!w-8" />
                </div>
                <b className="mt-2 max-sm:!text-[16px] max-sm:font-medium text-[15px] leading-tight">{a.name}</b>
                <p className="mt-0.5 text-[12px] leading-snug text-[#747775] max-sm:line-clamp-2 max-sm:!text-[14px]">{a.desc}</p>
                <div className="mt-auto w-full pt-3 max-sm:pt-2">
                  <div className="h-1.5 overflow-hidden rounded-full" style={{ background: "#e1e3e1" }}>
                    <span className="block h-full rounded-full" style={{ width: `${Math.max(pct, 3)}%`, background: "#0b57d0" }} />
                  </div>
                  <p className="mt-1 flex items-center justify-center max-sm:!text-[14px] gap-1 text-[11px] text-[#747775]">
                    {goal > 1 ? `${cur}/${goal} · ` : ""}+{a.xp} <Coin size={11} />
                  </p>
                  {a.gift && (
                    <p className="mt-0.5 text-[11px] font-semibold max-sm:!text-[14px] leading-snug" style={{ color: "#5b2be0" }}>
                      + {giftText(a.gift)}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {got.length > 0 && (
        <div>
          <h3 className="mb-3 text-[18px] font-black max-sm:!text-[17px] max-sm:font-normal">Conseguidas · {got.length}</h3>
          <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 ${FILA}`}>
            {got.map((a) => {
              const t = TIER[a.tier];
              return (
                <div key={a.code} className={`${FILA_ITEM} max-sm:w-[42%] max-sm:rounded-[16px] max-sm:p-3 flex flex-col items-center rounded-[20px] p-4 text-center ring-1 ring-black/10`} style={{ background: a.secret ? "linear-gradient(135deg,#f4f0ff,#fff6e0)" : "#fff" }}>
                  <div className="grid h-14 w-14 max-sm:h-11 max-sm:w-11 max-sm:text-[22px] place-items-center rounded-full text-[28px]" style={{ background: t.bg, boxShadow: `0 0 0 3px ${t.ring}` }}>
                    <EmojiIcon emoji={a.emoji} size={40} fallback="logros" className="max-sm:!h-8 max-sm:!w-8" />
                  </div>
                  <b className="mt-2 max-sm:!text-[16px] max-sm:font-medium text-[15px] leading-tight">{a.name}</b>
                  {a.secret && <span className="mt-0.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "#7c5cff" }}>Secreto</span>}
                  <p className="mt-0.5 text-[12px] leading-snug text-[#747775] max-sm:line-clamp-2 max-sm:!text-[14px]">{a.desc}</p>
                  <p className="mt-auto pt-2 text-[11px] font-semibold max-sm:!text-[14px]" style={{ color: "#137333" }}>
                    ✓ {formatDate(earned.get(a.code)!)}
                  </p>
                  {a.gift && (
                    <p className="mt-0.5 text-[11px] font-semibold max-sm:!text-[14px] leading-snug" style={{ color: "#5b2be0" }}>
                      + {giftText(a.gift)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {secrets.length > 0 && (
        <div>
          <h3 className="mb-3 text-[18px] font-black max-sm:!text-[17px] max-sm:font-normal">Secretas · {secrets.length}</h3>
          <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 ${FILA}`}>
            {secrets.map((a) => (
              <div
                key={a.code}
                title="Logro secreto: sigue explorando…"
                className={`${FILA_ITEM} max-sm:w-[42%] max-sm:rounded-[16px] max-sm:p-3 flex flex-col items-center rounded-[20px] border border-dashed p-4 text-center`}
                style={{ background: "linear-gradient(135deg,#f7f7fb,#f1effa)", borderColor: "#c9c3e6" }}
              >
                <div className="grid h-14 w-14 max-sm:h-11 max-sm:w-11 max-sm:text-[22px] place-items-center rounded-full text-[26px]" style={{ background: "#e9e6f5", color: "#8e84b8" }}>
                  ?
                </div>
                <b className="mt-2 max-sm:!text-[16px] max-sm:font-medium text-[15px] leading-tight" style={{ color: "#6c6396" }}>???</b>
                <p className="mt-0.5 text-[12px] leading-snug text-[#747775] max-sm:line-clamp-2 max-sm:!text-[14px]">{a.egg ? "Hay cosas escondidas por la web…" : "Llegará jugando y aprendiendo… o no."}</p>
                <p className="mt-auto flex items-center gap-1 pt-2 max-sm:!text-[14px] text-[11px] text-[#747775]">
                  +{a.xp} <Coin size={11} />
                </p>
                {a.gift && (
                  <p className="mt-0.5 text-[11px] font-semibold max-sm:!text-[14px]" style={{ color: "#5b2be0" }}>
                    + regalo sorpresa
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
