"use client";

import Coin from "@/components/rewards/coins/Coin";
import { useRef, useState, useTransition } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Link from "next/link";
import { deleteCourse, reorderCourses } from "@/lib/core/client-actions";
import type { CourseCard as Course } from "@/lib/courses/queries";
import { lockLabel } from "@/lib/courses/course-lock";
import { difficultyOf } from "@/lib/courses/course-difficulty";
import CourseForm from "@/components/courses/CourseForm";
import { PlusIcon } from "@/components/ui/icons";
import CourseBadge from "@/components/courses/CourseBadge";

type Other = { id: string; title: string };

/** Cuadrícula de cursos del administrador: se reordena arrastrando las tarjetas. */
export default function CourseGrid({ courses, showNew }: { courses: Course[]; showNew: boolean }) {
  const [items, setItems] = useState(courses);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const justDragged = useRef(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function onStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
    justDragged.current = true;
  }
  function onEnd(e: DragEndEvent) {
    setActiveId(null);
    setTimeout(() => (justDragged.current = false), 50);
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = items.findIndex((c) => c.id === active.id);
    const to = items.findIndex((c) => c.id === over.id);
    const next = arrayMove(items, from, to);
    const prev = items;
    setItems(next);
    setError(null);
    start(async () => {
      try {
        await reorderCourses(next.map((c) => c.id));
      } catch (err) {
        setItems(prev);
        setError((err as Error).message);
      }
    });
  }

  const active = items.find((c) => c.id === activeId);
  const others = items.map((c) => ({ id: c.id, title: c.title }));

  return (
    <>
      {error && <p className="mb-4 text-sm text-badge">{error}</p>}
      <DndContext
        id="course-grid"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={onStart}
        onDragEnd={onEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <SortableContext items={items.map((c) => c.id)} strategy={rectSortingStrategy}>
          <div
            className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
            onClickCapture={(e) => {
              // Evita abrir el curso al soltar una tarjeta arrastrada
              if (justDragged.current) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            {items.map((c, i) => (
              <SortableCard key={c.id} course={c} n={i + 1} others={others} />
            ))}
            {showNew && <NewTile others={others} />}
          </div>
        </SortableContext>
        <DragOverlay>
          {active && (
            <div className="rotate-2 cursor-grabbing rounded-[20px] shadow-2xl">
              <EditTile course={active} n={items.indexOf(active) + 1} others={others} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </>
  );
}

function SortableCard({ course, n, others }: { course: Course; n: number; others: Other[] }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: course.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex cursor-grab touch-manipulation flex-col active:cursor-grabbing ${isDragging ? "opacity-30" : ""}`}
      {...attributes}
      {...listeners}
    >
      <EditTile course={course} n={n} others={others} />
    </div>
  );
}

/** Tarjeta de edición: número de orden, estado, lecciones y dificultad, y los botones siempre a la vista. */
function EditTile({ course, n, others }: { course: Course; n: number; others: Other[] }) {
  const [editing, setEditing] = useState(false);
  const [, start] = useTransition();
  const stop = { onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onKeyDown: (e: React.KeyboardEvent) => e.stopPropagation() };
  const status = !course.published
    ? { text: "Borrador", cls: "bg-black/70 text-white" }
    : course.access === "private"
      ? { text: "🔒 Privado", cls: "bg-black/70 text-white" }
      : course.access !== "open"
        ? { text: `⏳ ${lockLabel(course, true)}`, cls: "bg-white/90 text-ink" }
        : null;
  return (
    <div className="group flex flex-1 flex-col overflow-hidden rounded-[20px] bg-white ring-1 ring-black/[.07] transition hover:ring-2 hover:ring-[#ff9f0a]">
      <div className="relative aspect-[1.87] overflow-hidden bg-line">
        {course.cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={course.cover} alt="" draggable={false} className={`h-full w-full object-cover ${course.published ? "" : "opacity-60 grayscale"}`} />
        )}
        <span className="absolute left-2 top-2 grid h-7 min-w-7 place-items-center rounded-full bg-black/75 px-2 text-[13px] font-bold text-white">{n}</span>
        <CourseBadge badge={course.badge} className="left-11 top-2" />
        <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-[14px] text-ink/70" title="Arrastra para mover">
          ⠿
        </span>
        {status && <span className={`absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-[11px] font-bold ${status.cls}`}>{status.text}</span>}
      </div>
      <div className="flex flex-1 flex-col px-3.5 pb-3 pt-2.5">
        <h3 className="truncate text-[15px] font-semibold">{course.title}</h3>
        <p className="mt-0.5 text-[12.5px] text-mute">
          {course.total} {course.total === 1 ? "lección" : "lecciones"} · {difficultyOf(course.difficulty, course.total).name}
          {course.sequential ? " · en orden" : ""}
          {course.bonus_coins ? <> · +{course.bonus_coins} <Coin /></> : ""}
        </p>
        <div className="mt-2.5 flex items-center gap-1.5" {...stop}>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="flex-1 whitespace-nowrap rounded-full bg-[#ff9f0a]/14 px-3 py-1.5 text-[13px] font-semibold text-[#a35400] transition hover:bg-[#ff9f0a]/25"
          >
            <span className="hidden sm:inline">✏️ </span>Editar
          </button>
          <Link href={`/classroom/${course.id}`} draggable={false} className="rounded-full bg-black/[.05] px-3 py-1.5 text-[13px] font-medium hover:bg-black/10">
            Abrir
          </Link>
          <button
            type="button"
            aria-label="Eliminar curso"
            title="Eliminar curso"
            onClick={() => {
              if (confirm(`¿Eliminar «${course.title}» y todas sus lecciones? No se puede deshacer.`)) start(() => deleteCourse(course.id));
            }}
            className="grid h-8 w-8 place-items-center rounded-full text-[14px] text-mute transition hover:bg-[#ff3b30]/10 hover:text-[#ff3b30]"
          >
            🗑
          </button>
        </div>
      </div>
      {editing && (
        <div {...stop}>
          <CourseForm course={course} others={others} onClose={() => setEditing(false)} />
        </div>
      )}
    </div>
  );
}

function NewTile({ others }: { others: Other[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-[#ff9f0a]/50 text-[15px] font-semibold text-[#a35400] transition hover:bg-[#ff9f0a]/[.06]"
      >
        <PlusIcon /> Nuevo curso
      </button>
      {open && <CourseForm others={others} onClose={() => setOpen(false)} />}
    </>
  );
}
