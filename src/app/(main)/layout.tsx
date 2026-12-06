import Celebrations from "@/components/Celebrations";
import EasterEggs from "@/components/EasterEggs";
import Header from "@/components/Header";
import ProfileSaver from "@/components/ProfileSaver";
import GameNotices from "@/components/game/GameNotices";
import { checkAchievements, pendingCelebrations, streakOf } from "@/lib/achievements";
import { requireUser } from "@/lib/auth";
import { parseLevelNames } from "@/lib/levels";
import { getCommunity } from "@/lib/queries";
import { pointsOf, touchUser } from "@/lib/social";
import { pendingNotices, syncUnlocks, welcomeBack } from "@/lib/unlocks";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  touchUser(user.id);
  welcomeBack(user.id);
  checkAchievements(user.id);
  syncUnlocks(user);
  const notices = pendingNotices(user.id);
  const celebrations = pendingCelebrations(user.id, pointsOf(user.id));
  return (
    <>
      <Header user={user} streak={streakOf(user.id).current} />
      <main className="mx-auto max-w-[1120px] px-5 pb-28 pt-8 md:py-10">{children}</main>
      <EasterEggs />
      <ProfileSaver email={user.email} name={user.name} avatar={user.avatar} />
      {/* Los avisos del juego esperan a que acaben los logros y subidas de nivel. */}
      {notices.length > 0 && celebrations.length === 0 && <GameNotices key={notices.map((n) => n.code).join()} items={notices} />}
      {celebrations.length > 0 && (
        <Celebrations
          key={celebrations.map((c) => (c.type === "level" ? `lvl${c.level}` : c.code)).join()}
          items={celebrations}
          levelNames={parseLevelNames(getCommunity().level_names)}
        />
      )}
    </>
  );
}
