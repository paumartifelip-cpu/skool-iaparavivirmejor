import Link from "next/link";
import type { CourseCard } from "@/lib/queries";
import { formalTitle } from "@/lib/text";
import { EyeOffIcon, LockIcon } from "./icons";

/** Vista clásica: lista sobria, sin imágenes y con títulos formales. */
export default function CourseList({
  courses,
  isLocked,
  startIndex,
}: {
  courses: CourseCard[];
  isLocked: (c: CourseCard) => boolean;
  startIndex: number;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="hidden grid-cols-[56px_1fr_120px_170px] gap-4 border-b border-line bg-page px-5 py-2.5 text-[12px] font-bold uppercase tracking-wide text-mute md:grid">
        <span>Nº</span>
        <span>Curso</span>
        <span>Lecciones</span>
        <span>Progreso</span>
      </div>
      <ul className="divide-y divide-line">
        {courses.map((c, i) => {
          const locked = isLocked(c);
          const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
          const title = c.formal_title || formalTitle(c.title);
          const row = (
            <div className="grid grid-cols-[40px_1fr] items-center gap-x-4 gap-y-2 px-5 py-4 md:grid-cols-[56px_1fr_120px_170px]">
              <span className="font-serif text-[20px] tabular-nums text-mute">{String(startIndex + i + 1).padStart(2, "0")}</span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {!c.published && <EyeOffIcon className="h-4 w-4 shrink-0 text-mute" />}
                  {locked && <LockIcon className="h-4 w-4 shrink-0 text-mute" />}
                  <h3 className="truncate font-serif text-[18px] font-semibold tracking-tight text-ink">{title}</h3>
                </div>
                <p className="mt-0.5 line-clamp-1 text-[14px] text-ink-2">{c.description}</p>
                {locked && (
                  <p className="mt-0.5 text-[12px] text-mute">
                    {c.access === "level" ? `Disponible a partir del nivel ${c.min_level}` : "Acceso restringido"}
                  </p>
                )}
              </div>
              <span className="col-start-2 text-[14px] text-ink-2 md:col-start-auto">
                {c.total} {c.total === 1 ? "lección" : "lecciones"}
              </span>
              <div className="col-start-2 flex items-center gap-3 md:col-start-auto">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-10 text-right text-[13px] tabular-nums text-mute">{pct} %</span>
              </div>
            </div>
          );
          return (
            <li key={c.id}>
              {locked ? (
                <div className="cursor-not-allowed opacity-70">{row}</div>
              ) : (
                <Link href={`/classroom/${c.id}`} className="block transition hover:bg-[#fafafc]">
                  {row}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
