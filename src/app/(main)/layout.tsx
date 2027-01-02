import { unlocksOf } from "@/lib/game/vm";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Celebrations, GameNotices, Tour } from "@/components/layout/LayoutLazy";
import EasterEggs from "@/components/layout/EasterEggs";
import Header from "@/components/layout/Header";
import InstallApp from "@/components/layout/InstallApp";
import LightBackdrop from "@/components/layout/LightBackdrop";
import ProfileSaver from "@/components/layout/ProfileSaver";
import Preload from "@/components/ui/Preload";
import IntentPrefetch from "@/components/layout/IntentPrefetch";
import NavFeedback from "@/components/layout/NavFeedback";
import TouchCalm from "@/components/layout/TouchCalm";
import EmbedResizer from "@/components/ui/EmbedResizer";
import { tourMap } from "@/lib/courses/tour-map";
import { checkAchievements, pendingCelebrations } from "@/lib/rewards/achievements";
import { inTrial, requireUser, type User } from "@/lib/auth/auth";
import PlanBar from "@/components/layout/PlanBar";
import TrialBar from "@/components/layout/TrialBar";
import { checkTrialMails } from "@/lib/billing/trial-mail";
import { openDay } from "@/lib/game/new-day";
import { defer } from "@/lib/core/defer";
import { viewModeCookie, type ViewMode } from "@/lib/courses/view";
import ViewModeSync from "@/components/layout/ViewModeSync";
import { DeskSide } from "@/components/layout/DeskNav";
import { getCommunity } from "@/lib/courses/queries";
import { xpOf } from "@/lib/game/game-rank";
import { pendingNotices, syncUnlocks, welcomeBack } from "@/lib/game/unlocks";
import { shouldCheckProgress } from "@/lib/core/progress-check";
import { checkStreakEgg } from "@/lib/game/streak-egg-server";

/**
 * Comprueba día, logros, desbloqueos y avisos en paralelo sin frenar el pintado de la página.
 * Si hay celebración o aviso pendiente, llega en streaming en cuanto termina.
 */
async function LayoutActivity({ user }: { user: User }) {
  if (await openDay(user.id)) await welcomeBack(user.id);
  if (await shouldCheckProgress(user.id)) await Promise.all([checkAchievements(user.id), syncUnlocks(user), checkStreakEgg(user.id)]);
  // Los logros llegan a su día en el juego: hasta entonces se ganan igual, pero sin la ventana de «¡Logro desbloqueado!»
  const u = user.role === "admin" ? null : await unlocksOf(user);
  const [notices, celebrations] = await Promise.all([
    pendingNotices(user.id),
    pendingCelebrations(user.id, xpOf(user.id), !u || !u.libres || u.logros),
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
  const [user, cookieMode, community] = await Promise.all([requireUser(), viewModeCookie(), getCommunity()]);
  // Aventura o Master: si este navegador no lo sabe, lo mira en la cuenta; si nunca lo ha elegido, a elegirlo
  let mode: ViewMode | null = cookieMode;
  if (!mode) {
    // Viene con la sesión (sin otro viaje a la base de datos)
    const vm = user.view_mode;
    mode = vm === "master" || vm === "aventura" ? vm : null;
    if (!mode) redirect("/elige");
  }
  const studyMode = mode === "master";
  // Recorrido por la escuela: mientras dura, no salen avisos ni celebraciones (llegan al terminarlo)
  const touring = (user.tour_step ?? 99) < 99;
  if (studyMode) defer(() => openDay(user.id));
  // Avisos por correo de la prueba gratis (como mucho una vez por hora, en segundo plano)
  defer(checkTrialMails);
  return (
    // Ordenador (Pau, 17-12-2026, «como en el móvil»): barra fija a la izquierda (data-pc="b"; ver globals.css). El móvil no cambia.
    <div data-pc="b" className="contents">
      <LightBackdrop />
      <DeskSide studyMode={studyMode} name={community.name.replace(/\s*\(.*\)$/, "")} avatar={community.avatar} />
      <Header user={user} studyMode={studyMode} pc="b" />
      <main className="pc-main mx-auto max-w-[1120px] px-5 pb-32 pt-6 max-sm:px-4 max-sm:pb-24 md:py-10">
        {user.role !== "admin" && inTrial(user) && (user.trial_kind === "skool" ? <PlanBar until={user.trial_until!} /> : <TrialBar until={user.trial_until!} />)}
        {children}
      </main>
      {!studyMode && <EasterEggs />}
      {/* Las pestañas más usadas, listas antes de tocarlas (sobre todo en el móvil), y cualquier enlace en cuanto lo apuntas */}
      <Preload hrefs={studyMode ? ["/inicio", "/classroom"] : ["/inicio", "/classroom", "/juego"]} delay={1200} />
      <IntentPrefetch />
      <NavFeedback />
      <TouchCalm />
      <EmbedResizer />
      {!cookieMode && <ViewModeSync />}
      <InstallApp quiet={touring} />
      <Suspense fallback={null}>
        <ProfileSaver email={user.email} name={user.name} avatar={user.avatar} />
      </Suspense>
      {/* En Master no salen avisos del juego ni celebraciones. */}
      {touring && <Tour start={user.tour_step ?? 0} name={user.name} studyMode={studyMode} map={await tourMap(user.role === "admin")} />}
      {!studyMode && !touring && (
        <Suspense fallback={null}>
          <LayoutActivity user={user} />
        </Suspense>
      )}
    </div>
  );
}
