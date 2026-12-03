"use client";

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
import { reorderCourses } from "@/lib/client-actions";
import type { CourseCard as Course } from "@/lib/queries";
import CourseCard, { NewCourseCard } from "./CourseCard";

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

  return (
    <>
      <p className="mb-4 text-sm text-mute">Arrastra las tarjetas para cambiar el orden de los cursos.</p>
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
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
            onClickCapture={(e) => {
              // Evita abrir el curso al soltar una tarjeta arrastrada
              if (justDragged.current) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            {items.map((c) => (
              <SortableCard key={c.id} course={c} />
            ))}
            {showNew && <NewCourseCard />}
          </div>
        </SortableContext>
        <DragOverlay>
          {active && (
            <div className="rotate-2 cursor-grabbing shadow-2xl">
              <CourseCard course={active} isAdmin locked={false} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </>
  );
}

function SortableCard({ course }: { course: Course }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: course.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex cursor-grab touch-manipulation flex-col active:cursor-grabbing ${isDragging ? "opacity-30" : ""}`}
      {...attributes}
      {...listeners}
    >
      <CourseCard course={course} isAdmin locked={false} />
    </div>
  );
}
