import { cached } from "@/lib/memo";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { levelFor } from "@/lib/levels";
import { leaderboard } from "@/lib/social";

export default function MiniLeaderboard() {
  const rows = cached("leader:30:5", 30_000, () => leaderboard(30, 5));
  return (
    <aside className="rounded-[26px] bg-white/85 ring-1 ring-black/[.04] shadow-[0_1px_2px_rgba(0,0,0,.04),0_10px_30px_rgba(0,0,0,.05)] backdrop-blur-xl p-5">
      <h3 className="mb-3 font-bold">Clasificación (30 días)</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-mute">Aún nadie ha ganado monedas. ¡Completa una lección o ayuda a alguien!</p>
      ) : (
        <ol className="space-y-2.5">
          {rows.map((r, i) => (
            <li key={r.id} className="flex items-center gap-3 text-[15px]">
              <span className="w-4 text-center font-bold text-mute">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
              <Avatar user={r} size={30} level={levelFor(r.total)} />
              <Link href={`/members/${r.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                {r.name}
              </Link>
              <span className="font-bold text-[#0071e3]">+{r.points}</span>
            </li>
          ))}
        </ol>
      )}
      <Link href="/leaderboards" className="mt-4 block text-center text-sm font-medium text-[#0071e3] hover:underline">
        Ver clasificación completa
      </Link>
    </aside>
  );
}
