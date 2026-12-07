import Coin from "@/components/rewards/coins/Coin";
import Link from "next/link";
import { getCommunity } from "@/lib/courses/queries";
import type { User } from "@/lib/auth/auth";
import { Suspense } from "react";
import { unreadNotifications } from "@/lib/community/social";
import { balanceOf, chestReadyAt } from "@/lib/rewards/coins";
import { db } from "@/lib/core/db";
import { seasonState } from "@/lib/rewards/season";
import { pathIsOpen } from "@/lib/game/game-path";
import NotificationBell from "@/components/layout/NotificationBell";
import SearchBox from "@/components/layout/SearchBox";
import NavTabs, { BottomTabs } from "@/components/layout/NavTabs";
import { SearchIcon } from "@/components/ui/icons";
import UserMenu from "@/components/layout/UserMenu";

export default async function Header({
  user,
  streak,
}: {
  user: User;
  streak: number;
}) {
  // Todo a la vez: cada consulta no espera a la anterior.
  const [community, coins, chestReady, season, frameRow, unread] = await Promise.all([
    getCommunity(),
    balanceOf(user.id),
    // El punto rojo del cofre solo si la tienda ya está abierta (si no, llevaría a un candado).
    Promise.all([pathIsOpen(user, "tienda"), chestReadyAt(user.id)]).then(([open, at]) => open && at === null),
    seasonState(user.id),
    db.prepare("SELECT frame FROM users WHERE id = ?").get(user.id) as Promise<{ frame: string | null } | undefined>,
    unreadNotifications(user.id),
  ]);
  const prizes = season.tiers.some((t) => t.reached && !t.claimed);
  const gameNews = prizes;
  const frame = frameRow?.frame ?? null;
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-black/[.06] bg-white/75 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-3 px-4 sm:gap-5 sm:px-5">
          <Link
            href="/classroom"
            data-egg="logo"
            className="flex min-w-0 shrink-0 items-center gap-2.5"
          >
            {community.avatar && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={community.avatar}
                alt=""
                className="h-8 w-8 rounded-[10px] object-cover"
              />
            )}
            <span className="hidden truncate text-[16px] font-semibold tracking-[-0.01em] sm:inline">
              {community.name}
            </span>
          </Link>
          <div className="hidden min-w-0 flex-1 md:flex">
            <Suspense
              fallback={
                <div className="h-10 flex-1 rounded-full bg-black/[.05]" />
              }
            >
              <SearchBox />
            </Suspense>
          </div>
          <span className="flex-1 md:hidden" />
          <div className="flex items-center gap-2.5 text-ink-2 sm:gap-4">
            <Link
              href="/search"
              aria-label="Buscar"
              className="grid h-9 w-9 place-items-center rounded-full hover:bg-black/[.05] md:hidden"
            >
              <SearchIcon />
            </Link>
            <Link
              href="/logros"
              title={
                streak
                  ? `Racha de ${streak} ${streak === 1 ? "día" : "días"} seguidos`
                  : "Entra cada día para empezar una racha"
              }
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[14px] font-semibold ${streak ? "bg-[#fff1e6] text-[#e8590c]" : "text-mute"}`}
            >
              <span className={streak ? "" : "grayscale"}>🔥</span>
              {streak}
            </Link>
            <Link
              href="/juego/tienda"
              title={
                chestReady
                  ? "¡Tu cofre gratis está listo!"
                  : "Tus monedas: gástalas en la tienda"
              }
              className="relative flex items-center gap-1 rounded-full bg-[#fff6d6] px-2.5 py-1 text-[14px] font-semibold text-[#8a5a00]"
            >
              <Coin size={17} />
              {coins}
              {chestReady && (
                <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-pulse rounded-full border-2 border-white bg-[#ff3b30]" />
              )}
            </Link>
            <NotificationBell unread={unread} />
            <UserMenu user={user} frame={frame} />
          </div>
        </div>
        <NavTabs dots={gameNews ? ["/juego"] : []} />
      </header>
      {/* Fuera de la cabecera: su desenfoque haría que «fixed» se pegara a ella y no a la pantalla */}
      <BottomTabs dots={gameNews ? ["/juego"] : []} />
    </>
  );
}
