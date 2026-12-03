"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteCourse } from "@/lib/client-actions";
import type { CourseCard as Course } from "@/lib/queries";
import CourseForm from "./CourseForm";
import ProgressBar from "./ProgressBar";
import { DotsIcon, EyeOffIcon, LockIcon, PlusIcon } from "./icons";

export default function CourseCard({ course, isAdmin, locked }: { course: Course; isAdmin: boolean; locked: boolean }) {
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setMenu(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const pct = course.total ? (course.done / course.total) * 100 : 0;

  const body = (
    <>
      <div className="relative aspect-[1.87] overflow-hidden bg-line">
        {course.cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={course.cover} alt="" draggable={false} className="h-full w-full object-cover" />
        )}
        {locked && (
          <div className="absolute inset-0 grid place-items-center bg-black/55 text-white">
            <div className="flex flex-col items-center gap-1 text-sm font-medium">
              <LockIcon className="h-7 w-7" />
              {course.access === "level" ? `Se desbloquea en el nivel ${course.min_level}` : "Curso privado"}
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col px-4 pb-5 pt-4">
        <h3 className="flex items-center gap-2 truncate text-[18px] font-bold leading-snug">
          {!course.published && <EyeOffIcon className="h-4 w-4 shrink-0 text-mute" />}
          <span className="truncate">{course.title}</span>
        </h3>
        <p className="mt-2 line-clamp-2 min-h-[48px] text-[16px] leading-[24px] text-ink-2">{course.description}</p>
        <div className="mt-auto pt-4">
          <ProgressBar pct={pct} />
        </div>
      </div>
    </>
  );

  return (
    <div className="lift group relative flex flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-white">
      {locked && !isAdmin ? (
        <div className="flex flex-1 cursor-not-allowed flex-col">{body}</div>
      ) : (
        <Link href={`/classroom/${course.id}`} draggable={false} className="flex flex-1 flex-col">
          {body}
        </Link>
      )}

      {isAdmin && (
        <div ref={ref} className="absolute right-2 top-2" onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <button
            onClick={() => setMenu((m) => !m)}
            className="grid h-8 w-8 place-items-center rounded-full bg-white/90 text-ink opacity-0 shadow transition group-hover:opacity-100 data-[open=true]:opacity-100"
            data-open={menu}
            aria-label="Opciones del curso"
          >
            <DotsIcon />
          </button>
          {menu && (
            <div className="absolute right-0 top-9 z-20 w-48 rounded-xl border border-line bg-white py-1.5 text-[15px] shadow-lg">
              <MenuItem onClick={() => { setMenu(false); setEditing(true); }}>Editar curso</MenuItem>
              <MenuItem
                danger
                onClick={() => {
                  if (confirm(`¿Eliminar «${course.title}» y todas sus lecciones? No se puede deshacer.`)) {
                    start(() => deleteCourse(course.id));
                  }
                }}
              >
                Eliminar curso
              </MenuItem>
            </div>
          )}
        </div>
      )}
      {editing && (
        <div onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <CourseForm course={course} onClose={() => setEditing(false)} />
        </div>
      )}
    </div>
  );
}

function MenuItem({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`block w-full px-4 py-2 text-left hover:bg-page ${danger ? "text-badge" : ""}`}>
      {children}
    </button>
  );
}

export function NewCourseCard() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex min-h-[340px] items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-[17px] text-mute hover:bg-white hover:text-ink-2"
      >
        <PlusIcon /> Nuevo curso
      </button>
      {open && <CourseForm onClose={() => setOpen(false)} />}
    </>
  );
}
