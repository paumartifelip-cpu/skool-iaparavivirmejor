"use client";

import { useState } from "react";
import CourseForm, { type CourseInput } from "@/components/courses/CourseForm";

/** Botón para administradores, arriba en la página del curso: abre el editor del curso. */
export default function EditCourseButton({ course, others }: { course: CourseInput; others: { id: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title="Solo lo ves tú (administrador)" className="shrink-0 rounded-full bg-[#ff9f0a]/12 px-3.5 py-2 text-[13px] font-semibold text-[#a35400] ring-1 ring-[#ff9f0a]/40 transition hover:bg-[#ff9f0a]/20">
        ✏️ Editar curso
      </button>
      {open && <CourseForm course={course} others={others} onClose={() => setOpen(false)} />}
    </>
  );
}
