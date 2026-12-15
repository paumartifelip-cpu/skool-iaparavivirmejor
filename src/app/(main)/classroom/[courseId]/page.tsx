import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import CourseSidebar from "@/components/courses/CourseSidebar";
import EditCourseButton from "@/components/courses/EditCourseButton";
import Countdown from "@/components/ui/Countdown";
import LessonInlineEditor from "@/components/courses/LessonInlineEditor";
import LessonQuiz from "@/components/courses/LessonQuiz";
import LessonView from "@/components/courses/LessonView";
import QuizEditor from "@/components/courses/QuizEditor";
import { getQuiz, getQuizResult, publicQuiz, quizWait } from "@/lib/courses/quiz";
import { routeFor, routeSteps } from "@/lib/courses/first-route";
import { CELEBRATIONS } from "@/lib/rewards/card-designs";
import { equipped } from "@/lib/rewards/market";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { requireUser } from "@/lib/auth/auth";
import { getCompletedLessonIds, getCourse, getCourseTree, listCourses } from "@/lib/courses/queries";
import { courseLocked } from "@/lib/auth/access";
import { lockLabel } from "@/lib/courses/course-lock";
import { courseTitle, getCourseView } from "@/lib/courses/view";
import { levelName } from "@/lib/rewards/levels";
import Preload from "@/components/ui/Preload";
import { findSubject, loadMasterPlan, masterLessonTitle, masterPlanRows, masterModuleTitle, subjectOfLesson } from "@/lib/courses/master";
import { db } from "@/lib/core/db";

/** Cursos publicados (todos, para el administrador) con lo que hace falta para saber si están cerrados. */
const openCourses = (isAdmin: boolean) =>
  db
    .prepare(`SELECT id, access, min_level, unlock_days, after_course, premiere_at FROM courses ${isAdmin ? "" : "WHERE published = 1 AND access <> 'private'"}`)
    .all() as Promise<{ id: string; access: string; min_level: number; unlock_days: number | null; after_course: string | null; premiere_at: string | null }[]>;
const doneLessons = (userId: string) => db.prepare("SELECT lesson_id FROM lesson_progress WHERE user_id = ?").all(userId) as Promise<{ lesson_id: string }[]>;

export default async function CoursePage({ params, searchParams }: PageProps<"/classroom/[courseId]">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const [{ courseId }, sp] = await Promise.all([params, searchParams]);
  // Todo lo que no depende de nada se pide a la vez (si el curso está cerrado, simplemente no se usa).
  const goal = user.goal ?? null;
  const route = routeFor(goal);
  const stepsSoon = route ? routeSteps(user, route) : Promise.resolve([]);
  stepsSoon.catch(() => {});
  // La lección que se pide en la dirección: su test se va leyendo ya. Solo se enseña si de verdad puede abrirla;
  // luego se vuelve a pedir y sale de la memoria de esta visita, sin otro viaje a la base de datos.
  if (typeof sp.md === "string" && sp.edit !== "1")
    void Promise.all([getQuiz(sp.md), getQuizResult(user.id, sp.md), quizWait(user.id, sp.md)]).catch(() => {});
  // El botón «Editar curso» (solo administradores) necesita la lista de cursos
  if (isAdmin) void listCourses(user.id, true).catch(() => {});
  const viewSoon = getCourseView();
  // Lo mismo con el plan de estudios, en la vista Máster
  const masterRows = viewSoon.then((v) => (v === "clasica" ? Promise.all([openCourses(isAdmin), masterPlanRows(isAdmin), doneLessons(user.id)]) : null));
  masterRows.catch(() => {});
  const [course, tree, completed, view, gear] = await Promise.all([
    getCourse(courseId),
    getCourseTree(courseId, isAdmin),
    getCompletedLessonIds(user.id, courseId),
    viewSoon,
    equipped(user.id),
  ]);
  if (!course || (!isAdmin && (!course.published || course.access === "private"))) notFound();
  // Vista Máster: unidades y sesiones con su título del plan de estudios (al editar, siempre los títulos reales).
  const master = view === "clasica" && !(isAdmin && sp.edit === "1");
  let modules = master
    ? tree.map((m) => ({
        ...m,
        title: masterModuleTitle(m.id) ?? m.title,
        lessons: m.lessons.map((l) => ({ ...l, title: masterLessonTitle(l.id) ?? l.title })),
      }))
    : tree;
  if (await courseLocked(user, course)) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-line bg-white p-8 text-center">
        <div className="mb-3 text-4xl">{course.access === "date" ? "🎬" : "🔒"}</div>
        <h1 className="text-xl font-bold">{course.title}</h1>
        <p className="mt-2 text-[15px] text-ink-2">
          {course.access === "level"
            ? `Este curso se desbloquea en el ${levelName(course.min_level)}. Tu nivel sube aprendiendo, entrando cada día y jugando.`
            : course.access === "time"
              ? `${lockLabel(course)} en la comunidad. Mientras tanto, sigue con los demás cursos.`
              : `${lockLabel(course)}. Mientras tanto, sigue con los demás cursos.`}
        </p>
        {course.access === "date" && course.premiere_at && <Countdown iso={course.premiere_at} />}
        {course.access === "after" && course.after_course && (
          <Link href={`/classroom/${course.after_course}`} className="mt-4 inline-block rounded-full bg-[#0071e3] px-5 py-2.5 text-[15px] font-semibold text-white">
            Ir a «{course.after_title}»
          </Link>
        )}
        <div className="mt-5 flex justify-center gap-3">
          <Link href="/community" className="rounded-full bg-ink text-white px-4 py-2.5 text-[15px] font-semibold">
            Ir a la comunidad
          </Link>
        </div>
      </div>
    );
  }

  // Vista Máster: la lista es la asignatura entera (sus bloques pueden venir de varios cursos).
  let doneIds = completed;
  let subject: { code: string; title: string } | null = null;
  if (master) {
    // Solo cursos que puede abrir: los cerrados (por nivel, fecha, tiempo o «después de») no enseñan sus lecciones ni sus vídeos
    const rowsC = await openCourses(isAdmin);
    const visibleIds = (await Promise.all(rowsC.map(async (c) => ((await courseLocked(user, c)) ? null : c.id)))).filter((x): x is string => !!x);
    const [plan, rows] = await Promise.all([
      loadMasterPlan(visibleIds, isAdmin),
      doneLessons(user.id),
    ]);
    const target = typeof sp.md === "string" ? sp.md : tree.flatMap((m) => m.lessons)[0]?.id;
    const inSubject = (s: { units: { lessons: { id: string }[] }[] }) => !!target && s.units.some((u) => u.lessons.some((l) => l.id === target));
    const asked = findSubject(plan, typeof sp.as === "string" ? sp.as : undefined);
    const found = asked && inSubject(asked.subject) ? asked : target ? subjectOfLesson(plan, target) : null;
    if (found) {
      modules = found.subject.units;
      doneIds = rows.map((r) => r.lesson_id);
      subject = { code: found.subject.code, title: found.subject.title };
    }
  }
  const lessons = modules.flatMap((m) => m.lessons);
  const picked = lessons.find((l) => l.id === sp.md) ?? lessons[0];
  // En la asignatura del máster, la lección puede ser de otro curso: se abre en su curso.
  if (subject && picked && picked.course_id !== course.id) redirect(`/classroom/${picked.course_id}?md=${picked.id}&as=${subject.code}`);
  const real = picked && tree.flatMap((m) => m.lessons).find((l) => l.id === picked.id);
  const lesson = real && picked ? { ...real, title: picked.title } : picked;
  // Lecciones en orden: no se abre una lección hasta acabar la anterior (los administradores lo ven todo)
  const doneSet = new Set(doneIds);
  const firstOpen = course.sequential && !isAdmin && !subject ? lessons.findIndex((l) => l.published && !doneSet.has(l.id)) : -1;
  const lockedFrom = firstOpen >= 0 ? firstOpen + 1 : null;
  // En la vista Máster la lista es la asignatura, pero el orden obligatorio sigue siendo el del propio curso
  const own = tree.flatMap((m) => m.lessons);
  const ownFirst = course.sequential && !isAdmin && subject ? own.findIndex((l) => l.published && !doneSet.has(l.id)) : -1;
  const blockedBy =
    lockedFrom !== null && lesson && lessons.findIndex((l) => l.id === lesson.id) >= lockedFrom
      ? lessons[firstOpen]
      : ownFirst >= 0 && lesson && own.findIndex((l) => l.id === lesson.id) > ownFirst
        ? own[ownFirst]
        : null;
  // El administrador ve la lección como un alumno; con «Editar lección» (?edit=1) aparece el editor.
  const editing = isAdmin && sp.edit === "1" && !!lesson;
  // Herramientas del índice (ordenar, añadir…) solo al editar, o si el curso aún está vacío.
  const treeTools = isAdmin && (editing || lessons.length === 0);
  const idx = lesson ? lessons.findIndex((l) => l.id === lesson.id) : -1;
  const publishedIds = new Set(lessons.filter((l) => l.published).map((l) => l.id));
  const doneCount = doneIds.filter((id) => publishedIds.has(id)).length;
  const [quizQuestions, steps, previousQuiz] = await Promise.all([
    lesson && !editing ? publicQuiz(lesson.id) : [],
    lesson ? stepsSoon : [],
    lesson && !editing ? getQuizResult(user.id, lesson.id) : null,
  ]);
  const pct = publishedIds.size ? (doneCount / publishedIds.size) * 100 : 0;

  const title = subject ? `${subject.code} · ${subject.title}` : courseTitle(course, view);
  const asQ = subject ? `&as=${subject.code}` : "";
  const hrefOf = (l?: { id: string; course_id: string }) => (l ? `/classroom/${l.course_id}?md=${l.id}${asQ}` : undefined);
  const nextLesson = lessons[idx + 1];
  // Si la lección es un paso de su ruta de la primera semana, «A continuación» lleva al siguiente paso (aunque sea de otro curso).
  const k = lesson ? steps.findIndex((s) => s.lessonId === lesson.id) : -1;
  const routeInfo =
    route && k >= 0
      ? { goal: route.goal, emoji: route.emoji, win: route.win, step: k + 1, total: steps.length, next: steps[k + 1] ? { href: `/classroom/${steps[k + 1].courseId}?md=${steps[k + 1].lessonId}`, title: steps[k + 1].title } : null }
      : undefined;
  const fx = gear.fx;
  // Diseño de lección: fondo blanco, estilo Google (en todos los cursos).
  const modern = true;
  const celebration = fx && Object.hasOwn(CELEBRATIONS, fx) ? CELEBRATIONS[fx] : null;

  return (
    // En pantallas medianas y grandes todo cabe sin bajar: índice y lección ocupan el alto de la ventana
    // y cada uno se desplaza por dentro si no le cabe.
    <div className={`game-light flex flex-col gap-6 md:-mt-4 ${modern ? "" : "md:h-[calc(100dvh-172px)]"}`}>
      {modern && <div aria-hidden className="pointer-events-none fixed inset-0 -z-[5] bg-white" />}
      {/* Barra mínima: volver, curso y progreso */}
      <div className="flex shrink-0 items-center gap-3">
        <Link href="/classroom" aria-label="Volver a los cursos" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-2 transition hover:bg-black/[.06] hover:text-ink">
          <ArrowLeftIcon className="h-5 w-5" />
        </Link>
        <h1 className={`min-w-0 flex-1 truncate ${modern ? "text-[20px] font-medium tracking-[-0.01em] text-[#1f1f1f]" : "text-[15px] font-medium text-mute"}`}>{title}</h1>
        {isAdmin &&
          (async () => {
            const all = await listCourses(user.id, true);
            const full = all.find((c) => c.id === course.id);
            return full ? <EditCourseButton course={full} others={all.map((c) => ({ id: c.id, title: c.title }))} /> : null;
          })()}
        {routeInfo && (
          <Link href="/classroom" title={`Tu ruta: ${routeInfo.goal}`} className="hidden shrink-0 text-[13px] font-medium text-mute hover:text-ink sm:inline">
            {routeInfo.emoji} Tu ruta · {routeInfo.step}/{routeInfo.total}
          </Link>
        )}
        {lesson && (
          <span className="flex shrink-0 items-center gap-3 text-[13px] tabular-nums text-mute">
            <span className="hidden h-[3px] w-24 overflow-hidden rounded-full bg-black/[.08] sm:block">
              <span className="block h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${pct}%` }} />
            </span>
            {idx + 1} / {lessons.length}
          </span>
        )}
      </div>

      <div className={`flex min-h-0 flex-1 flex-col md:flex-row ${modern ? "gap-10 md:items-start" : "gap-8"}`}>
        <CourseSidebar
          course={{ id: course.id, title }}
          // Solo lo que enseña el índice: ni el texto ni los vídeos de las demás lecciones viajan al navegador
          modules={modules.map((m) => ({
            ...m,
            lessons: m.lessons.map(({ id, course_id, module_id, title, position, published, video_url }) => ({ id, course_id, module_id, title, position, published, content: "", video_url: video_url ? "1" : null })),
          }))}
          completed={doneIds}
          linkSuffix={asQ}
          currentLessonId={lesson?.id}
          pct={pct}
          isAdmin={treeTools}
          lockedFrom={lockedFrom}
          modern={modern}
        />
        <section className={`min-w-0 flex-1 ${modern ? "" : "md:overflow-y-auto md:pr-2"}`}>
          {/* La clase siguiente se carga sola al rato: al pulsar «A continuación» sale al instante */}
          {!editing && !blockedBy && (routeInfo?.next?.href || nextLesson) && (
            <Preload hrefs={[routeInfo?.next?.href ?? hrefOf(nextLesson)!]} />
          )}
          {!lesson ? (
            <div className="py-16 text-center text-mute">
              {isAdmin
                ? "Este curso aún no tiene lecciones. Pulsa «＋ Lección» en el índice de la izquierda para crear la primera."
                : "Este curso aún no tiene lecciones. ¡Pronto habrá contenido!"}
            </div>
          ) : blockedBy ? (
            <div className="flex flex-col items-center py-24 text-center">
              <span className="text-[44px]">🔒</span>
              <h2 className="mt-4 text-[28px] font-semibold tracking-[-0.03em]">Esta lección aún está cerrada</h2>
              <p className="mt-2 max-w-[420px] text-[16px] text-mute">En este curso las lecciones van en orden. Termina primero «{blockedBy.title}».</p>
              <Link href={`/classroom/${course.id}?md=${blockedBy.id}`} className="mt-6 rounded-full bg-ink px-6 py-3 text-[15px] font-semibold text-white transition hover:scale-[1.03]">
                Ir a esa lección
              </Link>
            </div>
          ) : editing ? (
            <>
              {await (async () => {
                const quiz = await getQuiz(lesson.id);
                return (
                  <>
                    <LessonInlineEditor key={lesson.id} lesson={lesson} done={doneSet.has(lesson.id)} hasTest={quiz.length > 0} />
                    <QuizEditor key={`quiz-${lesson.id}`} lessonId={lesson.id} initial={quiz} />
                  </>
                );
              })()}
            </>
          ) : (
            <LessonView
              lesson={lesson}
              done={doneSet.has(lesson.id)}
              isAdmin={isAdmin}
              prevId={lessons[idx - 1]?.id}
              prevHref={hrefOf(lessons[idx - 1])}
              nextHref={hrefOf(nextLesson)}
              nextId={nextLesson?.id}
              nextTitle={nextLesson?.title}
              route={routeInfo}
              celebration={celebration}
              modern={modern}
              kicker={
                master
                  ? `${subject ? subject.code + " · " : ""}Unidad ${modules.findIndex((m) => m.lessons.some((l) => l.id === lesson.id)) + 1} · Sesión ${idx + 1}`
                  : undefined
              }
              needsTest={quizQuestions.length > 0 && !doneSet.has(lesson.id)}
              quiz={
                quizQuestions.length > 0 && (
                  <LessonQuiz key={lesson.id} lessonId={lesson.id} questions={quizQuestions} previous={previousQuiz} done={doneSet.has(lesson.id)} waitMs={await quizWait(user.id, lesson.id)} />
                )
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
