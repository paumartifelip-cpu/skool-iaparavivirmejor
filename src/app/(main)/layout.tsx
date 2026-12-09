import Celebrations from "@/components/layout/Celebrations";
import EasterEggs from "@/components/layout/EasterEggs";
import Header from "@/components/layout/Header";
import LightBackdrop from "@/components/layout/LightBackdrop";
import ProfileSaver from "@/components/layout/ProfileSaver";
import Preload from "@/components/ui/Preload";
import EmbedResizer from "@/components/ui/EmbedResizer";
import GameNotices from "@/components/game/GameNotices";
import { checkAchievements, pendingCelebrations, streakOf } from "@/lib/rewards/achievements";
import { requireUser } from "@/lib/auth/auth";
import { touchUser } from "@/lib/community/social";
import { xpOf } from "@/lib/game/game-rank";
import { pendingNotices, syncUnlocks, welcomeBack } from "@/lib/game/unlocks";
import { shouldCheckProgress } from "@/lib/core/progress-check";
import { checkTemples } from "@/lib/game/temples-server";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Primero lo que apunta cosas (día, regalos, logros, desbloqueos); luego se lee todo a la vez.
  if (await touchUser(user.id)) await welcomeBack(user.id);
  if (await shouldCheckProgress(user.id)) await Promise.all([checkAchievements(user.id), syncUnlocks(user), checkTemples(user.id)]);
  const [notices, celebrations, streak] = await Promise.all([
    pendingNotices(user.id),
    pendingCelebrations(user.id, xpOf(user.id)),
    streakOf(user.id),
  ]);
  return (
    <>
      <LightBackdrop />
      <Header user={user} streak={streak.current} />
      <main className="mx-auto max-w-[1120px] px-5 pb-28 pt-8 md:py-10">{children}</main>
      <EasterEggs />
      {/* Las dos pestañas más usadas, listas antes de tocarlas (sobre todo en el móvil) */}
      <Preload hrefs={["/community", "/classroom"]} delay={2500} />
      <EmbedResizer />
      <ProfileSaver email={user.email} name={user.name} avatar={user.avatar} />
      {/* Los avisos del juego esperan a que acaben los logros y subidas de rango. */}
      {notices.length > 0 && celebrations.length === 0 && <GameNotices key={notices.map((n) => n.code).join()} items={notices} />}
      {celebrations.length > 0 && (
        <Celebrations
          key={celebrations.map((c) => (c.type === "level" ? `lvl${c.level}` : c.code)).join()}
          items={celebrations}
        />
      )}
    </>
  );
}
