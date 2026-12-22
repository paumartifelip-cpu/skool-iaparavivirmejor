"use client";

import IntentLink from "@/components/ui/IntentLink";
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
import { addLesson, addModule, deleteModule, renameModule, reorderCourseTree } from "@/lib/core/client-actions";
import type { Lesson, Module } from "@/lib/courses/queries";
import { ChevronIcon, EyeOffIcon, GripIcon, LockIcon, PencilIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import Bola from "@/components/ui/Bola";

type Props = {
  course: { id: string; title: string };
  modules: Module[];
  completed: string[];
  currentLessonId?: string;
  pct: number;
  isAdmin: boolean;
  /** Lecciones en orden: a partir de esta posición (en todo el curso) están cerradas. */
  lockedFrom?: number | null;
  /** Diseño nuevo (fondo blanco, estilo Google). De momento solo en el curso de prueba. */
  modern?: boolean;
  /** Se añade a los enlaces de las lecciones (vista Máster: «&as=M5.01»). */
  linkSuffix?: string;
};

const M = (id: string) => `m:${id}`;
const L = (id: string) => `l:${id}`;

export default function CourseSidebar(props: Props) {
  // Se vuelve a montar cuando cambian los datos del servidor, para empezar del orden guardado.
  const sig = props.modules.map((m) => `${m.id}:${m.title}:${m.lessons.map((l) => l.id + l.title + l.published).join(",")}`).join("|");
  return <SidebarInner key={sig} {...props} />;
}

function SidebarInner({ course, modules: initial, completed, currentLessonId, pct, isAdmin, lockedFrom = null, modern = false, linkSuffix = "" }: Props) {
  const [modules, setModules] = useState(initial);
  const [active, setActive] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // En el móvil la lista va debajo de la lección y se abre con un botón
  const [shown, setShown] = useState(false);
  const justDragged = useRef(false);
  const done = new Set(completed);
  const total = modules.reduce((n, m) => n + m.lessons.length, 0);
  const order = new Map(modules.flatMap((m) => m.lessons).map((l, i) => [l.id, i]));
  const isClosed = (id: string) => lockedFrom !== null && !completed.includes(id) && (order.get(id) ?? 0) >= lockedFrom;
  const numOf = (id: string) => (order.get(id) ?? 0) + 1;
  const doneHere = modules.reduce((n, m) => n + m.lessons.filter((l) => done.has(l.id)).length, 0);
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
      data-lesson-list
      className={`${modern ? "" : "max-h-[50vh] overflow-y-auto py-2 md:min-h-0 md:max-h-none md:flex-1 md:overflow-y-auto"} ${pending ? "opacity-70" : ""}`}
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
            isClosed={isClosed}
            numOf={numOf}
            modern={modern}
            linkSuffix={linkSuffix}
          />
        ))}
      </SortableContext>
      {isAdmin && (
        <button
          onClick={() => {
            const t = prompt("Nombre del nuevo módulo", "Nuevo módulo");
            if (t !== null) start(() => addModule(course.id, t));
          }}
          className="mt-3 flex w-full items-center gap-1.5 rounded-[14px] px-3 py-2.5 text-[14px] text-mute hover:bg-black/[.04] hover:text-ink"
        >
          <PlusIcon className="h-4 w-4" /> Añadir módulo
        </button>
      )}
    </div>
  );

  return (
    <aside
      className={`order-last flex w-full shrink-0 flex-col lg:order-none lg:h-full ${
        modern ? "rounded-[12px] border border-[#e3e3e3] bg-white lg:w-[340px] lg:self-start" : "lg:w-[300px]"
      }`}
    >
      {modern ? (
        <>
        {!isAdmin && (
          <button type="button" onClick={() => setShown((x) => !x)} aria-expanded={shown} className="flex min-h-[68px] w-full items-center gap-3 px-4 py-2.5 text-left sm:hidden">
            <Bola name="cursos" size={32} />
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-semibold text-[#1f1f1f]">Todas las clases</span>
              <span className="block text-[14px] text-[#5f6368]">
                {doneHere} de {total} completadas
              </span>
            </span>
            <ChevronIcon className={`h-6 w-6 shrink-0 text-mute transition ${shown ? "-rotate-90" : "rotate-90"}`} />
          </button>
        )}
        <div className={`shrink-0 border-b border-[#e3e3e3] px-5 py-4 ${isAdmin ? "" : "max-sm:hidden"}`} title={course.title}>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[15px] font-semibold text-[#1f1f1f]">{linkSuffix ? "Contenido de la asignatura" : "Contenido del curso"}</p>
            <p className="shrink-0 text-[13px] tabular-nums text-[#5f6368]">
              {doneHere} de {total} completadas
            </p>
          </div>
          <span className="mt-3 block h-1 overflow-hidden rounded-full bg-[#e8eaed]">
            <span className="block h-full rounded-full bg-[#1a73e8] transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </span>
          {isAdmin && <p className="mt-2 text-[12px] text-[#5f6368]">Arrastra para ordenar.</p>}
        </div>
        </>
      ) : (
        <div className="shrink-0 px-3 pb-1" title={course.title}>
          <p className="text-[13px] tabular-nums text-mute">
            {total} lecciones{done.size > 0 ? ` · ${Math.round(pct)} % hecho` : ""}
          </p>
          {isAdmin && <p className="mt-0.5 text-[12px] text-mute/80">Arrastra para ordenar.</p>}
        </div>
      )}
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
      ) : modern ? (
        <div className={shown ? "max-sm:border-t max-sm:border-[#e3e3e3]" : "max-sm:hidden"}>{list}</div>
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
  isClosed,
  numOf,
  modern,
  linkSuffix,
}: {
  module: Module;
  courseId: string;
  done: Set<string>;
  currentLessonId?: string;
  isAdmin: boolean;
  canDelete: boolean;
  start: (fn: () => Promise<void>) => void;
  hideHeader: boolean;
  isClosed: (id: string) => boolean;
  numOf: (id: string) => number;
  modern: boolean;
  linkSuffix: string;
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
        <div className={`group flex items-center gap-1 ${modern ? "border-b border-[#e3e3e3] bg-[#f8f9fa] pr-2" : ""}`}>
          <button
            onClick={() => setOpen((o) => !o)}
            className={`flex min-w-0 flex-1 items-center gap-2 text-left ${
              modern ? "px-5 py-2.5 max-sm:min-h-[50px] max-sm:px-4 text-[#5f6368] hover:text-[#1f1f1f]" : "rounded-[12px] px-3 pb-1.5 pt-4 text-mute hover:text-ink"
            } ${isAdmin ? "cursor-grab active:cursor-grabbing" : ""}`}
            {...attributes}
            {...listeners}
          >
            {isAdmin && <GripIcon className="h-4 w-4 shrink-0 text-line group-hover:text-mute" />}
            {modern ? (
              <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
                <span className="truncate max-sm:whitespace-normal max-sm:text-[17px] max-sm:leading-snug text-[13px] font-semibold text-[#3c4043]">{m.title}</span>
                <span className="shrink-0 text-[12px] tabular-nums">
                  {m.lessons.length} {m.lessons.length === 1 ? "clase" : "clases"}
                </span>
              </span>
            ) : (
              <span className="truncate text-[12px] font-semibold uppercase tracking-[.14em]">{m.title}</span>
            )}
            <ChevronIcon className={`h-3.5 w-3.5 shrink-0 transition ${open ? "rotate-90" : ""}`} />
          </button>
          {isAdmin && (
            <div className={`shrink-0 transition ${modern ? "hidden group-hover:flex" : "flex opacity-0 group-hover:opacity-100"}`}>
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
          <ul ref={setDropRef} className="min-h-[8px]">
            {m.lessons.map((l) => (
              <LessonRow key={l.id} lesson={l} courseId={courseId} active={l.id === currentLessonId} done={done.has(l.id)} isAdmin={isAdmin} closed={isClosed(l.id)} n={numOf(l.id)} modern={modern} suffix={linkSuffix} />
            ))}
            {isAdmin && (
              <li>
                <button
                  onClick={() => start(() => addLesson(m.id))}
                  className="flex w-full items-center gap-2 rounded-[14px] px-3 py-2 text-[14px] text-mute hover:bg-black/[.04] hover:text-ink"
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
  closed,
  n,
  modern,
  suffix,
}: {
  suffix: string;
  lesson: Lesson;
  courseId: string;
  active: boolean;
  done: boolean;
  isAdmin: boolean;
  closed: boolean;
  n: number;
  modern: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: L(l.id), disabled: !isAdmin });
  if (modern) return <ModernRow {...{ l, courseId, active, done, isAdmin, closed, n, suffix, setNodeRef, transform, transition, isDragging, attributes, listeners }} />;
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`group/l ${isDragging ? "opacity-30" : ""}`}
      {...attributes}
      {...listeners}
    >
      <IntentLink
        href={`/classroom/${l.course_id || courseId}?md=${l.id}${isAdmin ? "&edit=1" : ""}${suffix}`}
        draggable={false}
        className={`my-px flex min-w-0 items-center gap-3 rounded-[14px] px-3 py-2.5 text-[15px] transition ${
          active ? "bg-white font-semibold text-ink shadow-[0_1px_2px_rgba(0,0,0,.05),0_8px_24px_-12px_rgba(0,0,0,.18)]" : "text-ink-2 hover:bg-black/[.04] hover:text-ink"
        } ${isAdmin ? "cursor-grab active:cursor-grabbing" : ""} ${closed ? "opacity-45" : ""}`}
      >
        {isAdmin && <GripIcon className="-ml-2 -mr-2 h-4 w-4 shrink-0 text-transparent group-hover/l:text-mute" />}
        {/* Estado: ✓ hecha, punto negro la actual, punto gris las que faltan */}
        <span className="grid w-4 shrink-0 place-items-center text-[13px] font-bold text-[#34c759]">
          {done ? "✓" : closed ? <LockIcon className="h-3.5 w-3.5 text-mute" /> : <span className={`h-[7px] w-[7px] rounded-full ${active ? "bg-ink" : "bg-black/15"}`} />}
        </span>
        <span className="min-w-0 flex-1 truncate">{l.title}</span>
        {!l.published && <EyeOffIcon className="h-4 w-4 shrink-0 text-mute" />}
      </IntentLink>
    </li>
  );
}

/** «Sesión 10 — Organiza tu ordenador» → etiqueta «Sesión 10» y nombre «Organiza tu ordenador». El título guardado no cambia. */
function splitTitle(title: string): { kicker: string | null; name: string } {
  const m = /^(.{0,24}?\d+)\s*[—–:\-]\s+(.+)$/.exec(title);
  return m ? { kicker: m[1].trim(), name: m[2] } : { kicker: null, name: title };
}

function ModernRow({
  l, courseId, active, done, isAdmin, closed, n, suffix, setNodeRef, transform, transition, isDragging, attributes, listeners,
}: {
  suffix: string;
  l: Lesson;
  courseId: string;
  active: boolean;
  done: boolean;
  isAdmin: boolean;
  closed: boolean;
  n: number;
  setNodeRef: (el: HTMLElement | null) => void;
  transform: Parameters<typeof CSS.Translate.toString>[0];
  transition: string | undefined;
  isDragging: boolean;
  attributes: ReturnType<typeof useSortable>["attributes"];
  listeners: ReturnType<typeof useSortable>["listeners"];
}) {
  const ref = useRef<HTMLLIElement | null>(null);
  const { name } = splitTitle(l.title);
  const meta = done ? "Completada" : l.video_url ? "Vídeo" : "Lectura";
  return (
    <li
      ref={(el) => {
        ref.current = el;
        setNodeRef(el);
      }}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`group/l border-b border-[#f1f3f4] outline-none last:border-b-0 focus-visible:ring-2 focus-visible:ring-[#1a73e8] ${isDragging ? "opacity-30" : ""}`}
      {...attributes}
      {...listeners}
    >
      <IntentLink
        href={`/classroom/${l.course_id || courseId}?md=${l.id}${isAdmin ? "&edit=1" : ""}${suffix}`}
        draggable={false}
        aria-current={active ? "page" : undefined}
        className={`relative flex min-w-0 items-start gap-4 px-5 py-3.5 max-sm:min-h-[50px] max-sm:gap-2.5 max-sm:px-4 outline-none transition-colors focus-visible:bg-[#f8f9fa] ${
          active ? "bg-[#e8f0fe]" : "hover:bg-[#f8f9fa]"
        } ${isAdmin ? "cursor-grab active:cursor-grabbing" : ""} ${closed ? "opacity-50" : ""}`}
      >
        {active && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-[#1a73e8]" />}
        <span className={`w-6 shrink-0 pt-[3px] text-[13px] font-medium tabular-nums ${active ? "text-[#1a73e8]" : "text-[#80868b]"}`}>
          {done ? (
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] text-[#188038]" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-label="Completada">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          ) : closed ? (
            <LockIcon className="h-4 w-4" />
          ) : (
            String(n).padStart(2, "0")
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-[15px] leading-[1.4] ${active ? "font-semibold text-[#1967d2]" : "font-medium text-[#202124]"}`}>{name}</span>
          <span className={`mt-0.5 block text-[13px] text-[#5f6368] ${active ? "" : "max-sm:hidden"}`}>{active ? "Estás aquí" : meta}</span>
        </span>
        {!l.published && <EyeOffIcon className="mt-1 h-4 w-4 shrink-0 text-[#5f6368]" />}
      </IntentLink>
    </li>
  );
}
