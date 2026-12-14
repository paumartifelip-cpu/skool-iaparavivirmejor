import { requireUser } from "@/lib/auth/auth";
import { goalOf, nextLessonFor, routeFor, routeSteps, ROUTES } from "@/lib/courses/first-route";
import NextStepCard, { type NextStepData } from "@/components/courses/NextStepCard";

/**
 * Arriba de los cursos: «Tu siguiente paso».
 * Si aún no ha elegido objetivo, se lo pregunta; si tiene ruta, el paso que le toca;
 * si no (o ya la acabó), la siguiente lección de lo último que estaba viendo.
 */
export default async function NextStep({ dark = false }: { dark?: boolean }) {
  const user = await requireUser();
  const goal = user.goal !== undefined ? user.goal : await goalOf(user.id);
  const route = routeFor(goal);
  const steps = route ? await routeSteps(user, route) : [];
  const routes = ROUTES.map(({ key, emoji, goal, win, bg }) => ({ key, emoji, goal, win, bg }));
  let data: NextStepData | null;
  if (goal === null) data = { mode: "pick" };
  else if (route && steps.some((s) => !s.done)) {
    data = { mode: "route", route: { key: route.key, emoji: route.emoji, goal: route.goal, win: route.win, bg: route.bg }, steps };
  } else {
    const next = await nextLessonFor(user);
    const finished = route && steps.length > 0 ? { goal: route.goal, win: route.win, emoji: route.emoji } : null;
    data = next || finished ? { mode: "next", next, finished } : null;
  }
  if (!data) return null;
  return <NextStepCard data={data} routes={routes} dark={dark} />;
}
