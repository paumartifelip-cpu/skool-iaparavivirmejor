import Link from "next/link";
import Bola from "@/components/ui/Bola";
import { notFound, redirect } from "next/navigation";
import CourseSidebar from "@/components/courses/CourseSidebar";
import EditCourseButton from "@/components/courses/EditCourseButton";
import Countdown from "@/components/ui/Countdown";
import LessonInlineEditor from "@/components/courses/LessonInlineEditor";
import LessonQuiz from "@/components/courses/LessonQuiz";
import LessonView from "@/components/courses/LessonView";
import QuizEditor from "@/components/courses/QuizEditor";
import { getQuiz, getQuizResult, publicQuiz, QUIZ_PASS, quizWait } from "@/lib/courses/quiz";
import { CELEBRATIONS } from "@/lib/rewards/card-designs";
import { equipped } from "@/lib/rewards/market";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { requireUser } from "@/lib/auth/auth";
import { getCompletedLessonIds, getCourse, getCourseTree, listCourses } from "@/lib/courses/queries";
import { courseLocked } from "@/lib/auth/access";
import { lockLabel } from "@/lib/courses/course-lock";
import { courseTitle, getCourseView, isStudyMode } from "@/lib/courses/view";
import PinLesson from "@/components/courses/PinLesson";
import { quizResume } from "@/lib/courses/quiz";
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
      <div className="mx-auto max-w-md rounded-2xl border border-line bg-white p-8 max-sm:p-5 text-center">
        <Bola name={course.access === "date" ? "calendario" : "bloqueado"} size={56} className="mx-auto mb-3 block" />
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
          <Link href={`/classroom/${course.after_course}`} className="mt-4 inline-block rounded-full bg-[#ff6a1a] px-6 py-3 max-sm:py-4 text-[17px] font-semibold text-white">
            Ir a «{course.after_title}»
          </Link>
        )}
        <div className="mt-5 flex justify-center gap-3">
          <Link href="/community" className="rounded-full bg-ink text-white px-4 py-2.5 max-sm:py-4 text-[15px] font-semibold">
            Ir a la comunidad
          </Link>
        </div>
      </div>
    );
  }

  // Sin lección en la dirección (entras al curso para continuar): se abre la primera que te falta, no siempre la 1.
  // Con el curso terminado, la primera.
  const ownLessons = tree.flatMap((m) => m.lessons);
  const doneOwn = new Set(completed);
  const startId = (ownLessons.find((l) => l.published && !doneOwn.has(l.id)) ?? ownLessons[0])?.id;
  const wanted = typeof sp.md === "string" ? sp.md : startId;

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
    const target = wanted;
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
  const picked = lessons.find((l) => l.id === wanted) ?? lessons.find((l) => l.id === startId) ?? lessons[0];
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
    lockedFrom !== null && lesson && !doneSet.has(lesson.id) && lessons.findIndex((l) => l.id === lesson.id) >= lockedFrom
      ? lessons[firstOpen]
      : ownFirst >= 0 && lesson && !doneSet.has(lesson.id) && own.findIndex((l) => l.id === lesson.id) > ownFirst
        ? own[ownFirst]
        : null;
  // El administrador ve la lección como un alumno; con «Editar lección» (?edit=1) aparece el editor.
  const editing = isAdmin && sp.edit === "1" && !!lesson;
  // Herramientas del índice (ordenar, añadir…) solo al editar, o si el curso aún está vacío.
  const treeTools = isAdmin && (editing || lessons.length === 0);
  const idx = lesson ? lessons.findIndex((l) => l.id === lesson.id) : -1;
  const publishedIds = new Set(lessons.filter((l) => l.published).map((l) => l.id));
  const doneCount = doneIds.filter((id) => publishedIds.has(id)).length;
  const [quizQuestions, previousQuiz] = await Promise.all([
    lesson && !editing ? publicQuiz(lesson.id) : [],
    lesson && !editing ? getQuizResult(user.id, lesson.id) : null,
  ]);
  const pct = publishedIds.size ? (doneCount / publishedIds.size) * 100 : 0;

  const title = subject ? `${subject.code} · ${subject.title}` : courseTitle(course, view);
  const asQ = subject ? `&as=${subject.code}` : "";
  const hrefOf = (l?: { id: string; course_id: string }) => (l ? `/classroom/${l.course_id}?md=${l.id}${asQ}` : undefined);
  const nextLesson = lessons[idx + 1];
  // Modo Master: solo estudio, sin monedas ni cromos
  const study = await isStudyMode();
  // Test aprobado pero lección sin completar (se cortó la conexión justo ahí, o la desmarcó): se completa sin repetirlo
  const passedTest = !!previousQuiz && previousQuiz.best_score / previousQuiz.total >= QUIZ_PASS - 1e-9;
  const fx = gear.fx;
  // Diseño de lección: fondo blanco, estilo Google (en todos los cursos).
  const modern = true;
  const celebration = fx && Object.hasOwn(CELEBRATIONS, fx) ? CELEBRATIONS[fx] : null;

  return (
    // En pantallas medianas y grandes todo cabe sin bajar: índice y lección ocupan el alto de la ventana
    // y cada uno se desplaza por dentro si no le cabe.
    <div className={`game-light flex flex-col gap-6 max-sm:-mt-4 max-sm:gap-3 md:-mt-4 ${modern ? "" : "md:h-[calc(100dvh-172px)]"}`}>
      {modern && <div aria-hidden className="pointer-events-none fixed inset-0 -z-[5] bg-white" />}
      {lesson && sp.md !== lesson.id && <PinLesson href={`${hrefOf(lesson)}${editing ? "&edit=1" : ""}`} />}
      {/* Barra mínima: volver, curso y progreso */}
      <div className="flex shrink-0 items-center gap-3 max-sm:gap-2">
        <Link href="/classroom" aria-label="Volver a los cursos" className="grid h-10 w-10 max-sm:-ml-2 max-sm:flex max-sm:h-12 max-sm:w-auto max-sm:items-center max-sm:gap-1.5 max-sm:px-2 max-sm:font-semibold max-sm:text-[#c2410c] shrink-0 place-items-center rounded-full text-ink-2 transition hover:bg-black/[.06] hover:text-ink">
          <ArrowLeftIcon className="h-5 w-5 max-sm:h-6 max-sm:w-6" />
          <span className="text-[16px] sm:hidden">Cursos</span>
        </Link>
        <h1 className={`min-w-0 flex-1 truncate max-sm:text-right max-sm:!text-[17px] max-sm:!text-[#56565b] ${modern ? "text-[20px] font-medium tracking-[-0.01em] text-[#1f1f1f]" : "text-[15px] font-medium text-mute"}`}>{title}</h1>
        {isAdmin &&
          (async () => {
            const all = await listCourses(user.id, true);
            const full = all.find((c) => c.id === course.id);
            return full ? <EditCourseButton course={full} others={all.map((c) => ({ id: c.id, title: c.title }))} /> : null;
          })()}
        {lesson && (
          <span className="flex shrink-0 items-center gap-3 text-[13px] tabular-nums text-mute max-sm:hidden">
            <span className="hidden h-[3px] w-24 overflow-hidden rounded-full bg-black/[.08] sm:block">
              <span className="block h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${pct}%` }} />
            </span>
            {idx + 1} / {lessons.length}
          </span>
        )}
      </div>

      {/* Índice a la izquierda solo cuando cabe al lado de la lección (desde 1024 px); en pantallas medianas, debajo, como en el móvil */}
      <div className={`flex min-h-0 flex-1 flex-col lg:flex-row ${modern ? "gap-10 max-sm:gap-5 lg:items-start" : "gap-8"}`}>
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
          {!editing && !blockedBy && nextLesson && (
            <Preload hrefs={[hrefOf(nextLesson)!]} />
          )}
          {!lesson ? (
            <div className="py-16 text-center text-mute">
              {isAdmin
                ? "Este curso aún no tiene lecciones. Pulsa «＋ Lección» en el índice de la izquierda para crear la primera."
                : "Este curso aún no tiene lecciones. ¡Pronto habrá contenido!"}
            </div>
          ) : blockedBy ? (
            <div className="flex flex-col items-center py-24 max-sm:py-8 text-center">
              <Bola name="bloqueado" size={96} className="max-sm:!h-20 max-sm:!w-20" />
              <h2 className="mt-4 text-[28px] font-semibold tracking-[-0.03em]">Esta lección aún está cerrada</h2>
              <p className="mt-2 max-w-[420px] text-[16px] text-mute">En este curso las lecciones van en orden. Termina primero «{blockedBy.title}».</p>
              <Link href={`/classroom/${course.id}?md=${blockedBy.id}`} className="mt-6 rounded-full bg-ink px-6 py-3 max-sm:w-full max-sm:py-4 text-[15px] font-semibold text-white transition hover:scale-[1.03]">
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
              celebration={celebration}
              modern={modern}
              kicker={
                master
                  ? `${subject ? subject.code + " · " : ""}Unidad ${modules.findIndex((m) => m.lessons.some((l) => l.id === lesson.id)) + 1} · Sesión ${idx + 1}`
                  : undefined
              }
              study={study}
              needsTest={quizQuestions.length > 0 && !doneSet.has(lesson.id) && !passedTest}
              quiz={
                quizQuestions.length > 0 && (
                  <LessonQuiz key={lesson.id} lessonId={lesson.id} questions={quizQuestions} previous={previousQuiz} done={doneSet.has(lesson.id)} waitMs={await quizWait(user.id, lesson.id)} nextHref={hrefOf(nextLesson)} study={study} resume={await quizResume(user.id, lesson.id)} />
                )
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
