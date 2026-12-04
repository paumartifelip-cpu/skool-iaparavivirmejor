"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { addLesson, addModule, deleteModule, renameModule, reorderCourseTree } from "@/lib/client-actions";
import type { Lesson, Module } from "@/lib/queries";
import { ChevronIcon, EyeOffIcon, GripIcon, PencilIcon, PlusIcon, TrashIcon } from "./icons";

type Props = {
  course: { id: string; title: string };
  modules: Module[];
  completed: string[];
  currentLessonId?: string;
  pct: number;
  isAdmin: boolean;
};

const M = (id: string) => `m:${id}`;
const L = (id: string) => `l:${id}`;

export default function CourseSidebar(props: Props) {
  // Se vuelve a montar cuando cambian los datos del servidor, para empezar del orden guardado.
  const sig = props.modules.map((m) => `${m.id}:${m.title}:${m.lessons.map((l) => l.id + l.title + l.published).join(",")}`).join("|");
  return <SidebarInner key={sig} {...props} />;
}

function SidebarInner({ course, modules: initial, completed, currentLessonId, pct, isAdmin }: Props) {
  const [modules, setModules] = useState(initial);
  const [active, setActive] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const justDragged = useRef(false);
  const done = new Set(completed);
  const total = modules.reduce((n, m) => n + m.lessons.length, 0);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const moduleOf = (dndId: string) =>
    dndId.startsWith("m:")
      ? modules.find((m) => M(m.id) === dndId)
      : dndId.startsWith("drop:")
        ? modules.find((m) => `drop:${m.id}` === dndId)
        : modules.find((m) => m.lessons.some((l) => L(l.id) === dndId));

  function persist(next: Module[]) {
    start(async () => {
      try {
        await reorderCourseTree(course.id, next.map((m) => ({ moduleId: m.id, lessonIds: m.lessons.map((l) => l.id) })));
      } catch (e) {
        alert((e as Error).message);
        setModules(initial);
      }
    });
  }

  function onStart(e: DragStartEvent) {
    setActive(String(e.active.id));
    justDragged.current = true;
  }

  // Mover una lección a otro módulo mientras se arrastra
  function onOver(e: DragOverEvent) {
    const a = String(e.active.id);
    const o = e.over ? String(e.over.id) : null;
    if (!o || !a.startsWith("l:")) return;
    const from = moduleOf(a);
    const to = moduleOf(o);
    if (!from || !to || from.id === to.id) return;
    setModules((ms) => {
      const lesson = from.lessons.find((l) => L(l.id) === a)!;
      return ms.map((m) => {
        if (m.id === from.id) return { ...m, lessons: m.lessons.filter((l) => l.id !== lesson.id) };
        if (m.id === to.id) {
          const idx = o.startsWith("l:") ? m.lessons.findIndex((l) => L(l.id) === o) : m.lessons.length;
          const lessons = [...m.lessons];
          lessons.splice(idx < 0 ? lessons.length : idx, 0, { ...lesson, module_id: m.id });
          return { ...m, lessons };
        }
        return m;
      });
    });
  }

  function onEnd(e: DragEndEvent) {
    setActive(null);
    setTimeout(() => (justDragged.current = false), 50);
    const a = String(e.active.id);
    const o = e.over ? String(e.over.id) : null;
    let next = modules;
    if (o && a !== o) {
      if (a.startsWith("m:")) {
        const target = moduleOf(o);
        const from = modules.findIndex((m) => M(m.id) === a);
        const to = target ? modules.indexOf(target) : -1;
        if (from >= 0 && to >= 0) next = arrayMove(modules, from, to);
      } else if (o.startsWith("l:")) {
        const mod = moduleOf(a);
        if (mod && mod === moduleOf(o)) {
          const from = mod.lessons.findIndex((l) => L(l.id) === a);
          const to = mod.lessons.findIndex((l) => L(l.id) === o);
          next = modules.map((m) => (m.id === mod.id ? { ...m, lessons: arrayMove(m.lessons, from, to) } : m));
        }
      }
    }
    setModules(next);
    const before = initial.map((m) => m.id + ":" + m.lessons.map((l) => l.id).join(",")).join("|");
    const after = next.map((m) => m.id + ":" + m.lessons.map((l) => l.id).join(",")).join("|");
    if (before !== after) persist(next);
  }

  const activeLesson: Lesson | undefined = active?.startsWith("l:")
    ? modules.flatMap((m) => m.lessons).find((l) => L(l.id) === active)
    : undefined;
  const activeModule = active?.startsWith("m:") ? modules.find((m) => M(m.id) === active) : undefined;

  const list = (
    <div
      className={`max-h-[50vh] overflow-y-auto px-3 py-3 md:max-h-none md:min-h-0 md:flex-1 ${pending ? "opacity-70" : ""}`}
      onClickCapture={(e) => {
        if (justDragged.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <SortableContext items={modules.map((m) => M(m.id))} strategy={verticalListSortingStrategy}>
        {modules.map((m) => (
          <ModuleBlock
            key={m.id}
            module={m}
            courseId={course.id}
            done={done}
            currentLessonId={currentLessonId}
            isAdmin={isAdmin}
            canDelete={modules.length > 1}
            start={start}
            hideHeader={!isAdmin && modules.length === 1}
          />
        ))}
      </SortableContext>
      {isAdmin && (
        <button
          onClick={() => {
            const t = prompt("Nombre del nuevo módulo", "Nuevo módulo");
            if (t !== null) start(() => addModule(course.id, t));
          }}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-line py-2.5 text-sm text-mute hover:bg-page hover:text-ink"
        >
          <PlusIcon className="h-4 w-4" /> Añadir módulo
        </button>
      )}
    </div>
  );

  return (
    <aside className="order-last flex w-full shrink-0 flex-col md:order-none overflow-hidden rounded-[28px] bg-white shadow-[0_1px_3px_rgba(0,0,0,.06),0_20px_50px_-30px_rgba(0,40,120,.3)] ring-1 ring-black/5 md:h-full md:w-[320px]">
      <div className="shrink-0 border-b border-black/[.06] px-5 py-3.5" title={course.title}>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] font-semibold uppercase tracking-[.18em] text-mute">Índice</p>
          <span className="text-[13px] font-semibold tabular-nums text-[#0a84ff]">
            {done.size > 0 ? `${Math.round(pct)} % · ` : ""}
            {total} lecciones
          </span>
        </div>
        {isAdmin && <p className="mt-1 text-xs text-mute">Arrastra módulos y lecciones para ordenarlos.</p>}
      </div>
      {isAdmin ? (
        <DndContext
          id="course-tree"
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onStart}
          onDragOver={onOver}
          onDragEnd={onEnd}
          onDragCancel={() => {
            setActive(null);
            setModules(initial);
          }}
        >
          {list}
          <DragOverlay>
            {activeLesson && (
              <div className="rounded-lg bg-white px-3 py-2.5 text-[15px] shadow-xl ring-1 ring-line">{activeLesson.title}</div>
            )}
            {activeModule && (
              <div className="rounded-lg bg-white px-3 py-2.5 text-[15px] font-bold shadow-xl ring-1 ring-line">
                {activeModule.title} · {activeModule.lessons.length} lecciones
              </div>
            )}
          </DragOverlay>
        </DndContext>
      ) : (
        list
      )}
    </aside>
  );
}

const iconBtn = "grid h-7 w-7 place-items-center rounded-md text-mute hover:bg-white hover:text-ink disabled:opacity-30";

function ModuleBlock({
  module: m,
  courseId,
  done,
  currentLessonId,
  isAdmin,
  canDelete,
  start,
  hideHeader,
}: {
  module: Module;
  courseId: string;
  done: Set<string>;
  currentLessonId?: string;
  isAdmin: boolean;
  canDelete: boolean;
  start: (fn: () => Promise<void>) => void;
  hideHeader: boolean;
}) {
  const [open, setOpen] = useState(true);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: M(m.id), disabled: !isAdmin });
  const { setNodeRef: setDropRef } = useDroppable({ id: `drop:${m.id}`, data: { moduleId: m.id }, disabled: !isAdmin });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`mb-1 ${isDragging ? "opacity-30" : ""}`}
    >
      {!hideHeader && (
        <div className="group flex items-center gap-1">
          <button
            onClick={() => setOpen((o) => !o)}
            className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2.5 text-left hover:bg-page ${isAdmin ? "cursor-grab active:cursor-grabbing" : ""}`}
            {...attributes}
            {...listeners}
          >
            {isAdmin && <GripIcon className="h-4 w-4 shrink-0 text-line group-hover:text-mute" />}
            <ChevronIcon className={`h-4 w-4 shrink-0 transition ${open ? "rotate-90" : ""}`} />
            <span className="truncate text-[15px] font-bold">{m.title}</span>
          </button>
          {isAdmin && (
            <div className="flex shrink-0 opacity-0 transition group-hover:opacity-100">
              <button title="Añadir lección" className={iconBtn} onClick={() => start(() => addLesson(m.id))}>
                <PlusIcon className="h-4 w-4" />
              </button>
              <button
                title="Renombrar"
                className={iconBtn}
                onClick={() => {
                  const t = prompt("Nombre del módulo", m.title);
                  if (t !== null) start(() => renameModule(m.id, t));
                }}
              >
                <PencilIcon className="h-4 w-4" />
              </button>
              <button
                title="Eliminar módulo"
                disabled={!canDelete}
                className={iconBtn}
                onClick={() => {
                  if (confirm(`¿Eliminar el módulo «${m.title}» y sus ${m.lessons.length} lecciones?`)) start(() => deleteModule(m.id));
                }}
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}
      {open && (
        <SortableContext items={m.lessons.map((l) => L(l.id))} strategy={verticalListSortingStrategy}>
          <ul ref={setDropRef} className={`${hideHeader ? "" : "pl-3"} min-h-[8px]`}>
            {m.lessons.map((l) => (
              <LessonRow key={l.id} lesson={l} courseId={courseId} active={l.id === currentLessonId} done={done.has(l.id)} isAdmin={isAdmin} />
            ))}
            {isAdmin && (
              <li>
                <button
                  onClick={() => start(() => addLesson(m.id))}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-mute hover:bg-page hover:text-ink"
                >
                  <PlusIcon className="h-4 w-4" /> Lección
                </button>
              </li>
            )}
          </ul>
        </SortableContext>
      )}
    </div>
  );
}

function LessonRow({
  lesson: l,
  courseId,
  active,
  done,
  isAdmin,
}: {
  lesson: Lesson;
  courseId: string;
  active: boolean;
  done: boolean;
  isAdmin: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: L(l.id), disabled: !isAdmin });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`group/l ${isDragging ? "opacity-30" : ""}`}
      {...attributes}
      {...listeners}
    >
      <Link
        href={`/classroom/${courseId}?md=${l.id}`}
        draggable={false}
        className={`my-0.5 flex min-w-0 items-center gap-3 rounded-xl px-2.5 py-2 text-[15px] transition ${
          active ? "bg-[#0a84ff]/10 font-semibold text-ink ring-1 ring-[#0a84ff]/40" : "hover:bg-black/[.04]"
        } ${isAdmin ? "cursor-grab active:cursor-grabbing" : ""}`}
      >
        {isAdmin && <GripIcon className="-ml-1.5 -mr-1.5 h-4 w-4 shrink-0 text-transparent group-hover/l:text-mute" />}
        {/* Estado de la lección: ▶ la actual, ✓ las hechas, aro vacío las que faltan */}
        <span
          className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
            done ? "bg-[#34c759] text-white" : active ? "bg-[#0a84ff] text-white shadow-[0_0_12px_rgba(10,132,255,.5)]" : "ring-2 ring-inset ring-black/10"
          }`}
        >
          {done ? "✓" : active ? "▶" : ""}
        </span>
        <span className="min-w-0 flex-1 truncate">{l.title}</span>
        {!l.published && <EyeOffIcon className="h-4 w-4 shrink-0 text-mute" />}
      </Link>
    </li>
  );
}
