"use client";

import { closestCorners, DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import SidebarTree, { type SidebarKit, type SidebarProps } from "./CourseSidebarTree";

/** Las piezas de arrastrar (dnd-kit) del índice del curso. Solo para administradores. */
const DRAG: SidebarKit = {
  Frame: function Frame({ onStart, onOver, onEnd, onCancel, overlay, children }) {
    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
    const ids = (e: { active: { id: string | number }; over: { id: string | number } | null }) => [String(e.active.id), e.over ? String(e.over.id) : null] as const;
    return (
      <DndContext id="course-tree" sensors={sensors} collisionDetection={closestCorners} onDragStart={(e) => onStart(String(e.active.id))} onDragOver={(e) => onOver(...ids(e))} onDragEnd={(e) => onEnd(...ids(e))} onDragCancel={onCancel}>
        {children}
        <DragOverlay>{overlay}</DragOverlay>
      </DndContext>
    );
  },
  Items: ({ ids, children }) => (
    <SortableContext items={ids} strategy={verticalListSortingStrategy}>
      {children}
    </SortableContext>
  ),
  Item: function Item({ id, children }) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
    return children({ node: setNodeRef, style: { transform: CSS.Translate.toString(transform), transition }, dragging: isDragging, handle: { ...attributes, ...listeners } });
  },
  Drop: function Drop({ id, children }) {
    const { setNodeRef } = useDroppable({ id: `drop:${id}`, data: { moduleId: id } });
    return children(setNodeRef);
  },
};

export default function CourseSidebarAdmin(props: SidebarProps) {
  return <SidebarTree {...props} kit={DRAG} />;
}
