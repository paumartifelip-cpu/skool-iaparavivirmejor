import { Suspense } from "react";
import Link from "next/link";
import CourseConsole from "@/components/courses/CourseConsole";
import MasterPlan from "@/components/courses/MasterPlan";
import { loadMasterPlan } from "@/lib/courses/master";
import CourseGrid from "@/components/courses/CourseGrid";
import { requireUser } from "@/lib/auth/auth";
import { cinemaExtras, latestEpisodes, getCompletedLessonIds, getCourseTree, listCourses } from "@/lib/courses/queries";
import SeriesModal from "@/components/courses/cinema/SeriesModal";
import { getCertificateId } from "@/lib/rewards/cards";
import CourseCinema from "@/components/courses/cinema/CourseCinema";
import { courseLocked } from "@/lib/auth/access";
import NextStep from "@/components/courses/NextStep";
import Quests from "@/components/rewards/Quests";
import ViewToggle from "@/components/courses/ViewToggle";
import { getCourseView, isStudyMode } from "@/lib/courses/view";
import { db } from "@/lib/core/db";

const lessonsDone = async (userId: string) =>
  ((await db.prepare("SELECT COUNT(*) AS n FROM lesson_progress WHERE user_id = ?").get(userId)) as { n: number }).n;

export default async function ClassroomPage({ searchParams }: PageProps<"/classroom">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const all = await listCourses(user.id, isAdmin);
  const visible = isAdmin ? all : all.filter((c) => c.access !== "private");
  // Todo a la vez: nada de esto depende de lo demás.
  const [sp, rawView, studyMode, lockedList, done] = await Promise.all([
    searchParams,
    getCourseView(),
    isStudyMode(),
    Promise.all(visible.map(async (c) => ((await courseLocked(user, c)) ? c.id : null))),
    isAdmin ? 3 : lessonsDone(user.id),
  ]);
  const view = studyMode ? "clasica" : rawView;
  const lockedIds = new Set(lockedList.filter(Boolean));
  const isLocked = (c: (typeof visible)[number]): boolean => lockedIds.has(c.id);
  // Al principio, una sola lista: «Tu siguiente paso». Las misiones del día salen a partir de 3 lecciones.
  const showQuests = done >= 3;

  // Modo edición (solo admin): todos los cursos a la vez, para ordenarlos y editarlos
  if (isAdmin && sp.editar === "1") {
    const drafts = visible.filter((c) => !c.published).length;
    return (
      <div className="-mt-2">
        <div className="overflow-hidden rounded-[28px] bg-white ring-[3px] ring-[#ff9f0a]">
          <div className="flex items-center justify-center gap-2 bg-[repeating-linear-gradient(135deg,#ff9f0a_0_14px,#ffaa26_14px_28px)] px-4 py-1.5 text-[12px] font-bold uppercase tracking-[.14em] text-[#3d2300]">
            <span className="whitespace-nowrap">✏️ Modo edición</span>
            <span className="opacity-50">·</span>
            <span className="normal-case tracking-normal">
              Solo administradores<span className="hidden sm:inline">: los alumnos no ven esta pantalla</span>
            </span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-4 px-6 pb-5 pt-5 sm:px-8">
            <div>
              <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.03em]">Ordenar y editar cursos</h1>
              <p className="mt-1 text-[15px] text-mute">
                {visible.length} cursos · {visible.length - drafts} publicados{drafts ? ` · ${drafts} en borrador` : ""} · Arrastra una tarjeta para cambiar el orden
              </p>
            </div>
            <Link href="/classroom" className="rounded-full bg-ink px-6 py-2.5 text-[15px] font-semibold text-white transition hover:scale-[1.03]">
              ✓ Listo
            </Link>
          </div>
        </div>
        <div className="mt-6">
          <CourseGrid key={visible.map((c) => c.id + c.title + c.cover + c.published + c.access + c.difficulty).join()} courses={visible} showNew />
        </div>
      </div>
    );
  }

  if (view === "cine") {
    const [extras, latest] = await Promise.all([cinemaExtras(user.id), latestEpisodes()]);
    const none = { lastAt: null, popular: 0, newLessons: 0, nextLesson: null, nextTitle: null, nextVideo: null, firstVideo: null, inList: 0 };
    const series = visible.map((c) => ({ ...c, ...(extras[c.id] ?? none) }));
    const open = typeof sp.serie === "string" ? series.find((c) => c.id === sp.serie) : undefined;
    const similar = open
      ? [
          ...series.filter((c) => c.id !== open.id && c.shelf && c.shelf === open.shelf),
          ...series.filter((c) => c.id !== open.id && (!c.shelf || c.shelf !== open.shelf)),
        ]
          .filter((c) => !isLocked(c))
          .slice(0, 6)
      : [];
    const openData = open
      ? await Promise.all([getCourseTree(open.id, isAdmin), getCompletedLessonIds(user.id, open.id), getCertificateId(user.id, open.id)]).then(
          ([modules, completed, certificate]) => ({ modules, completed, certificate }),
        )
      : null;
    return (
      <>
        <CourseCinema
          toolbar={<ViewToggle view={view} />}
          lead={
            <Suspense fallback={null}>
              <NextStep dark />
            </Suspense>
          }
          footer={
            showQuests ? (
              <Suspense fallback={null}>
                <Quests />
              </Suspense>
            ) : null
          }
          courses={series}
          episodes={latest.filter((e) => {
            const c = series.find((x) => x.id === e.course_id);
            return c && !isLocked(c);
          })}
          firstName={user.name.split(" ")[0]}
          isLocked={isLocked}
          isAdmin={isAdmin}
        />
        {open && (
          <SeriesModal
            key={open.id}
            course={open}
            modules={openData!.modules}
            completed={new Set(openData!.completed)}
            locked={isLocked(open)}
            similar={similar}
            certificate={openData!.certificate}
          />
        )}
      </>
    );
  }

  const toolbar =
    isAdmin || !studyMode ? (
      <div className="flex flex-wrap items-center gap-2">
        {isAdmin && (
          <Link
            href="/classroom?editar=1"
            title="Solo lo ves tú (administrador)"
            className="rounded-full bg-[#ff9f0a]/12 px-4 py-2 text-[14px] font-semibold text-[#a35400] ring-1 ring-[#ff9f0a]/40 transition hover:bg-[#ff9f0a]/20"
          >
            ✏️ Ordenar y editar
          </Link>
        )}
        {!studyMode && <ViewToggle view={view} />}
      </div>
    ) : null;

  // Vista Máster: el programa como plan de estudios (módulos → asignaturas)
  if (view === "clasica") {
    const ids = visible.filter((c) => isAdmin || c.published).map((c) => c.id);
    const [plan, doneRows] = await Promise.all([
      loadMasterPlan(ids, isAdmin),
      db.prepare("SELECT lesson_id FROM lesson_progress WHERE user_id = ?").all(user.id) as Promise<{ lesson_id: string }[]>,
    ]);
    const doneIds = new Set(doneRows.map((r) => r.lesson_id));
    const modules = plan.map((m) => ({
      roman: m.roman,
      title: m.title,
      summary: m.summary,
      courses: m.subjects.map((s) => {
        const ls = s.units.flatMap((u) => u.lessons);
        const next = ls.find((l) => !doneIds.has(l.id)) ?? ls[0];
        return {
          code: s.code,
          title: s.title,
          character: s.character,
          units: s.units.length,
          total: ls.length,
          done: ls.filter((l) => doneIds.has(l.id)).length,
          locked: s.courseIds.every((id) => lockedIds.has(id)),
          href: `/classroom/${next.course_id}?md=${next.id}&as=${s.code}`,
        };
      }),
    }));
    return <MasterPlan modules={modules} toolbar={toolbar} />;
  }

  // Vista ilustrada: biblioteca estilo consola (el admin puede pasar a ordenar y editar)
  return (
    <CourseConsole
      courses={visible.map((c) => ({ ...c, locked: isLocked(c) }))}
      toolbar={toolbar}
      top={
        <Suspense fallback={null}>
          <NextStep />
        </Suspense>
      }
      footer={
        showQuests ? (
          <Suspense fallback={null}>
            <Quests />
          </Suspense>
        ) : null
      }
    />
  );
}
