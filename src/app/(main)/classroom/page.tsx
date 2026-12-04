import Link from "next/link";
import CourseCard from "@/components/CourseCard";
import CourseConsole from "@/components/CourseConsole";
import CourseGrid from "@/components/CourseGrid";
import { requireUser } from "@/lib/auth";
import { COURSES_PER_PAGE, cinemaExtras, latestEpisodes, getCompletedLessonIds, getCourseTree, listCourses } from "@/lib/queries";
import SeriesModal from "@/components/cinema/SeriesModal";
import { getCertificateId } from "@/lib/cards";
import CourseCinema from "@/components/cinema/CourseCinema";
import { levelOf } from "@/lib/social";
import CourseList from "@/components/CourseList";
import CourseMosaic from "@/components/CourseMosaic";
import NextStep from "@/components/NextStep";
import Quests from "@/components/Quests";
import ViewToggle from "@/components/ViewToggle";
import { getCourseView } from "@/lib/view";

export default async function ClassroomPage({ searchParams }: PageProps<"/classroom">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const all = listCourses(user.id, isAdmin);
  const visible = isAdmin ? all : all.filter((c) => c.access !== "private");
  const pages = Math.max(1, Math.ceil((visible.length + (isAdmin ? 1 : 0)) / COURSES_PER_PAGE));
  const sp = await searchParams;
  const p = Math.min(pages, Math.max(1, Number(sp.p) || 1));
  const slice = visible.slice((p - 1) * COURSES_PER_PAGE, p * COURSES_PER_PAGE);
  const memberLevel = levelOf(user.id);
  const view = await getCourseView();
  const isLocked = (c: (typeof slice)[number]): boolean => !isAdmin && (c.access === "private" || (c.access === "level" && memberLevel < c.min_level));

  if (view === "mosaico") {
    return <CourseMosaic courses={visible.map((c) => ({ ...c, locked: isLocked(c) }))} toolbar={<ViewToggle view={view} />} top={<NextStep />} />;
  }

  if (view === "cine") {
    const extras = cinemaExtras(user.id);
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
    return (
      <>
        <CourseCinema
          toolbar={<ViewToggle view={view} />}
          lead={<NextStep dark />}
          footer={<Quests />}
          courses={series}
          episodes={latestEpisodes().filter((e) => {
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
            modules={getCourseTree(open.id, isAdmin)}
            completed={new Set(getCompletedLessonIds(user.id, open.id))}
            locked={isLocked(open)}
            similar={similar}
            certificate={getCertificateId(user.id, open.id)}
          />
        )}
      </>
    );
  }

  // Vistas ilustrada y clásica: biblioteca estilo consola (el admin puede pasar a ordenar y editar)
  const editing = isAdmin && sp.editar === "1";
  if ((view === "ilustrada" || view === "clasica") && !editing) {
    return (
      <CourseConsole
          classic={view === "clasica"}
          courses={visible.map((c) => ({ ...c, locked: isLocked(c) }))}
          toolbar={
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <Link href="/classroom?editar=1" className="rounded-full bg-black/[.05] px-4 py-2 text-[14px] font-medium hover:bg-black/10">
                  ✏️ Ordenar y editar
                </Link>
              )}
              <ViewToggle view={view} />
            </div>
          }
          top={<NextStep />}
          footer={<Quests />}
        />
    );
  }

  return (
    <>
      {editing && (
        <div className="mb-5">
          <Link href="/classroom" className="text-[15px] font-medium text-[#0071e3] hover:underline">
            ‹ Volver a los cursos
          </Link>
        </div>
      )}
      {p === 1 && !editing && (
        <div className="mb-6 space-y-6">
          <NextStep />
          <Quests />
        </div>
      )}
      <div className="mb-5 flex items-center justify-between gap-3">
        <span className="text-[14px] text-mute">
          {editing ? "Ordenar y editar cursos" : "Vista clásica · títulos formales, sin imágenes"}
        </span>
        <ViewToggle view={view} />
      </div>
      {view === "clasica" && !editing ? (
        <CourseList courses={slice} isLocked={isLocked} startIndex={(p - 1) * COURSES_PER_PAGE} />
      ) : isAdmin ? (
        <CourseGrid key={slice.map((c) => c.id + c.title + c.cover + c.published).join()} courses={slice} showNew={p === pages} />
      ) : (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {slice.map((c) => (
          <CourseCard
            key={c.id}
            course={c}
            isAdmin={isAdmin}
            locked={c.access === "private" || (c.access === "level" && memberLevel < c.min_level)}
          />
        ))}
      </div>
      )}
      {pages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-2 text-[15px]">
          {p > 1 && (
            <Link href={`/classroom?${editing ? "editar=1&" : ""}p=${p - 1}`} className="rounded-lg px-3 py-2 text-mute hover:bg-white">
              ‹ Anterior
            </Link>
          )}
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={`/classroom?${editing ? "editar=1&" : ""}p=${n}`}
              className={`grid h-9 w-9 place-items-center rounded-full ${n === p ? "bg-ink text-white font-semibold" : "text-mute hover:bg-white"}`}
            >
              {n}
            </Link>
          ))}
          {p < pages && (
            <Link href={`/classroom?${editing ? "editar=1&" : ""}p=${p + 1}`} className="rounded-lg px-3 py-2 text-mute hover:bg-white">
              Siguiente ›
            </Link>
          )}
        </div>
      )}
    </>
  );
}
