import Bola from "@/components/ui/Bola";
import Link from "next/link";
import { getCommunity } from "@/lib/courses/queries";
import type { User } from "@/lib/auth/auth";
import { Suspense, cache } from "react";
import { unreadNotifications } from "@/lib/community/social";
import { openDay } from "@/lib/game/new-day";
import { streakOf } from "@/lib/rewards/achievements";
import { balanceOf, chestReadyAt } from "@/lib/rewards/coins";
import { passReady } from "@/lib/game/passport";
import { pathIsOpen } from "@/lib/game/game-path";
import NotificationBell from "@/components/layout/NotificationBell";
import SearchBox from "@/components/layout/SearchBox";
import NavTabs, { BottomTabs } from "@/components/layout/NavTabs";
import { SearchIcon } from "@/components/ui/icons";
import UserMenu from "@/components/layout/UserMenu";
import SectionName from "@/components/layout/SectionName";

/** Racha, monedas y campana: se cargan en paralelo sin frenar la cabecera ni el contenido de la página. */
async function HeaderStatus({ user }: { user: User }) {
  const [streak, coins, chestReady, unread] = await Promise.all([
    openDay(user.id).then(() => streakOf(user.id)),
    balanceOf(user.id),
    // El punto rojo del cofre solo si el cofre ya está abierto (si no, llevaría a un candado).
    Promise.all([pathIsOpen(user, "hoy"), chestReadyAt(user.id)]).then(([open, at]) => open && at === null),
    unreadNotifications(user.id),
  ]);
  const s = streak.current;
  return (
    <>
      <Link
        prefetch={false}
        href="/juego/objetivos/racha"
        title={
          s
            ? `Racha de ${s} ${s === 1 ? "día" : "días"} seguidos`
            : "Entra cada día para empezar una racha"
        }
        className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[14px] font-semibold max-sm:hidden ${s ? "bg-[#fff1e6] text-[#e8590c]" : "text-mute"}`}
      >
        <Bola name="o-racha" size={20} className={`-my-1 ${s ? "" : "opacity-50 grayscale"}`} />
        {s}
      </Link>
      <Link
        prefetch={false}
        href={chestReady ? "/juego/objetivos/cofre" : "/juego/tienda"}
        title={
          chestReady
            ? "¡Tu cofre gratis está listo!"
            : "Tus monedas: gástalas en la tienda"
        }
        data-egg="coins"
        className="relative flex items-center gap-1 rounded-full max-sm:hidden bg-[#fff6d6] px-2.5 py-1 text-[14px] font-semibold text-[#8a5a00]"
      >
        <Bola name="o-monedas" size={18} className="-my-1" />
        {coins}
        {chestReady && (
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-pulse rounded-full border-2 border-white bg-[#ff3b30]" />
        )}
      </Link>
      <NotificationBell unread={unread} />
    </>
  );
}

function HeaderStatusFallback() {
  return (
    <>
      <span className="inline-block max-sm:hidden h-[29px] w-[52px] rounded-full bg-black/[.04]" aria-hidden />
      <span className="inline-block max-sm:hidden h-[29px] w-[62px] rounded-full bg-[#fff6d6]/60" aria-hidden />
      <span className="inline-block h-9 w-9 max-sm:h-11 max-sm:w-11 rounded-full bg-black/[.04]" aria-hidden />
    </>
  );
}

async function HeaderBell({ user }: { user: User }) {
  const unread = await unreadNotifications(user.id);
  return <NotificationBell unread={unread} />;
}

/** Pestañas con novedades (premios del pasaporte por recoger; los administradores no recogen). Una sola consulta por página. */
const dotsOf = cache(async (id: string, admin: boolean): Promise<string[]> => {
  const ready = admin ? 0 : await passReady(id);
  return ready > 0 ? ["/juego/objetivos"] : [];
});
export const tabDots = (user: User) => dotsOf(user.id, user.role === "admin");

async function HeaderTabs({ user, mobile = false }: { user: User; mobile?: boolean }) {
  const dots = await tabDots(user);
  return mobile ? <BottomTabs dots={dots} /> : <NavTabs dots={dots} />;
}

/** Tu foto: en el móvil, el puntito naranja solo si dentro de /yo hay algo nuevo (Álbum, Objetivos…). */
async function HeaderMenu({ user, frame }: { user: User; frame: string | null }) {
  return <UserMenu user={user} frame={frame} dots={await tabDots(user)} />;
}

/** «pc="b"»: en el ordenador, los apartados van en la barra de la izquierda (DeskSide); arriba, solo buscar, tus datos, la campana y tu foto. */
export default async function Header({ user, studyMode = false, pc = null }: { user: User; studyMode?: boolean; pc?: "b" | null }) {
  // getCommunity() está en memoria (cached): la cabecera se pinta al instante sin esperar al resto de consultas.
  const community = await getCommunity();
  const frame = user.frame ?? null;
  return (
    <>
      <header data-site-head className="sticky top-0 z-10 border-b border-black/[.06] bg-white/80 backdrop-blur-md backdrop-saturate-150 max-sm:border-black/[.04] max-sm:bg-white max-sm:[backdrop-filter:none]">
        <div className="pc-head-row mx-auto flex h-16 max-w-[1120px] items-center gap-2 px-4 max-sm:h-14 max-sm:gap-1 max-[360px]:px-3 sm:gap-5 sm:px-5">
          <Link
            href="/inicio"
            data-egg="logo"
            aria-label={community.name}
            className={`flex min-w-0 shrink-0 items-center gap-2.5 max-sm:min-h-12 max-sm:shrink max-sm:gap-2 ${pc === "b" ? "md:hidden" : ""}`}
          >
            {community.avatar && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={community.avatar}
                alt=""
                className="h-8 w-8 shrink-0 rounded-[10px] object-cover max-sm:hidden"
              />
            )}
            <span className="hidden truncate text-[16px] font-semibold tracking-[-0.01em] sm:inline">
              {community.name}
            </span>
            {/* En el móvil, sin logo: solo el nombre del apartado (en Inicio, Cursos y Comunidad, el título grande de la página) */}
            <SectionName fallback={community.name.replace(/\s*\(.*\)$/, "")} />
          </Link>
          <div className={`hidden min-w-0 flex-1 md:flex ${pc === "b" ? "max-w-[420px]" : ""}`}>
            <Suspense
              fallback={
                <div className="h-10 flex-1 rounded-full bg-black/[.05]" />
              }
            >
              <SearchBox who={`${user.role}:${studyMode ? "master" : "aventura"}`} />
            </Suspense>
          </div>
          {/* Móvil, en el juego: aquí se mete «‹» y la cápsula de racha, monedas y Paúntos (GameTabs), así arriba hay
              UNA sola barra fija con todo, no dos (Pau, 17-12-2026) */}
          <div id="head-slot" className="flex min-w-0 items-center gap-2 empty:hidden sm:hidden" />
          <span className={`flex-1 ${pc === "b" ? "" : "md:hidden"}`} />
          <div className="flex items-center shrink-0 gap-1 text-ink-2 max-sm:gap-0 sm:gap-4">
            <Link
              href="/search"
              aria-label="Buscar"
              className="grid h-12 w-12 place-items-center rounded-full hover:bg-black/[.05] max-sm:hidden md:hidden"
            >
              <SearchIcon className="h-7 w-7 max-sm:h-[22px] max-sm:w-[22px]" />
            </Link>
            {studyMode ? (
              <Suspense fallback={<span className="inline-block h-9 w-9 rounded-full bg-black/[.04]" aria-hidden />}>
                <HeaderBell user={user} />
              </Suspense>
            ) : (
              <Suspense fallback={<HeaderStatusFallback />}>
                <HeaderStatus user={user} />
              </Suspense>
            )}
            {/* En el móvil (en el ordenador abre el menú de siempre) lleva a /yo, donde está «Buscar»: arriba, solo la campana y tu foto */}
            {studyMode ? (
              <UserMenu user={user} frame={null} studyMode />
            ) : (
              <Suspense fallback={<UserMenu user={user} frame={frame} />}>
                <HeaderMenu user={user} frame={frame} />
              </Suspense>
            )}
          </div>
        </div>
        {pc ? null : studyMode ? (
          <NavTabs studyMode />
        ) : (
          <Suspense fallback={<NavTabs />}>
            <HeaderTabs user={user} />
          </Suspense>
        )}
      </header>
      {/* Fuera de la cabecera: su desenfoque haría que «fixed» se pegara a ella y no a la pantalla */}
      {studyMode ? (
        <BottomTabs studyMode />
      ) : (
        <Suspense fallback={<BottomTabs />}>
          <HeaderTabs user={user} mobile />
        </Suspense>
      )}
    </>
  );
}
