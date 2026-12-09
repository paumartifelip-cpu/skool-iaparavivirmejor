import { Suspense } from "react";
import Celebrations from "@/components/layout/Celebrations";
import EasterEggs from "@/components/layout/EasterEggs";
import Header from "@/components/layout/Header";
import InstallAppBanner from "@/components/layout/InstallAppBanner";
import LightBackdrop from "@/components/layout/LightBackdrop";
import ProfileSaver from "@/components/layout/ProfileSaver";
import Preload from "@/components/ui/Preload";
import EmbedResizer from "@/components/ui/EmbedResizer";
import GameNotices from "@/components/game/GameNotices";
import { checkAchievements, pendingCelebrations } from "@/lib/rewards/achievements";
import { requireUser, type User } from "@/lib/auth/auth";
import { touchUser } from "@/lib/community/social";
import { defer } from "@/lib/core/defer";
import { isStudyMode } from "@/lib/courses/view";
import { xpOf } from "@/lib/game/game-rank";
import { pendingNotices, syncUnlocks, welcomeBack } from "@/lib/game/unlocks";
import { shouldCheckProgress } from "@/lib/core/progress-check";
import { checkStreakEgg } from "@/lib/game/streak-egg-server";

/**
 * Comprueba día, logros, desbloqueos y avisos en paralelo sin frenar el pintado de la página.
 * Si hay celebración o aviso pendiente, llega en streaming en cuanto termina.
 */
async function LayoutActivity({ user }: { user: User }) {
  if (await touchUser(user.id)) await welcomeBack(user.id);
  if (await shouldCheckProgress(user.id)) await Promise.all([checkAchievements(user.id), syncUnlocks(user), checkStreakEgg(user.id)]);
  const [notices, celebrations] = await Promise.all([
    pendingNotices(user.id),
    pendingCelebrations(user.id, xpOf(user.id)),
  ]);
  if (celebrations.length > 0) {
    return (
      <Celebrations
        key={celebrations.map((c) => (c.type === "level" ? `lvl${c.level}` : c.code)).join()}
        items={celebrations}
      />
    );
  }
  if (notices.length > 0) {
    return <GameNotices key={notices.map((n) => n.code).join()} items={notices} />;
  }
  return null;
}

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const [user, studyMode] = await Promise.all([requireUser(), isStudyMode()]);
  if (studyMode) defer(() => touchUser(user.id));
  return (
    <>
      <LightBackdrop />
      <Header user={user} studyMode={studyMode} />
      <main className="mx-auto max-w-[1120px] px-5 pb-28 pt-8 md:py-10">{children}</main>
      {!studyMode && <EasterEggs />}
      {/* Las dos pestañas más usadas, listas antes de tocarlas (sobre todo en el móvil) */}
      <Preload hrefs={["/community", "/classroom"]} delay={2500} />
      <EmbedResizer />
      <InstallAppBanner />
      <ProfileSaver email={user.email} name={user.name} avatar={user.avatar} />
      {/* En Modo estudio no salen avisos del juego ni celebraciones. */}
      {!studyMode && (
        <Suspense fallback={null}>
          <LayoutActivity user={user} />
        </Suspense>
      )}
    </>
  );
}
