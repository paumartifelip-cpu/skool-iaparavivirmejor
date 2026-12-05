"use client";

import { useState } from "react";
import CourseForm, { type CourseInput } from "./CourseForm";

/** Botón para administradores, arriba en la página del curso: abre el editor del curso. */
export default function EditCourseButton({ course }: { course: CourseInput }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="shrink-0 rounded-full px-3.5 py-2 text-[13px] font-medium text-mute transition hover:bg-black/[.06] hover:text-ink">
        ✏️ Editar curso
      </button>
      {open && <CourseForm course={course} onClose={() => setOpen(false)} />}
    </>
  );
}
