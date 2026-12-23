"use client";

import CourseDesk from "@/components/courses/CourseDesk";
import { useCallback, useMemo, useState } from "react";
import { sounds } from "@/lib/core/fx";
import type { CourseCard as Course } from "@/lib/courses/queries";
import CoursePreview from "@/components/courses/CoursePreview";
import WarmImages from "@/components/ui/WarmImages";
import CourseListMobile from "@/components/courses/CourseListMobile";
import { APPS_SHELF, isAppsShelf } from "@/lib/courses/apps";
import { shelfRank } from "@/lib/courses/phases";

type Item = Course & { locked: boolean };

const pctOf = (c: Course) => (c.total ? Math.round((c.done / c.total) * 100) : 0);
const stateOf = (c: Course) => (c.total > 0 && c.done >= c.total ? "hecho" : c.done > 0 ? "curso" : "nuevo");

/** Vista ilustrada de los cursos: el curso por el que seguir y los apartados (CourseListMobile en el móvil, CourseDesk en el ordenador). */
export default function CourseConsole({
  courses,
  toolbar,
}: {
  courses: Item[];
  toolbar: React.ReactNode;
}) {
  // Al entrar: de los que tienes a medias, el último en el que hiciste algo (o el primero que puedes empezar).
  // Una lección copiada en dos cursos cuenta en los dos a la vez: gana el que llevas más avanzado.
  const start = useMemo(
    () => courses.filter((c) => !c.locked && stateOf(c) === "curso").sort((a, b) => (b.last_at ?? "").localeCompare(a.last_at ?? "") || pctOf(b) - pctOf(a))[0] ?? courses.find((c) => !c.locked && stateOf(c) === "nuevo") ?? courses[0],
    [courses],
  );
  // Al pulsar un curso no se entra: se abre su ventana (portada, de qué va, sus bloques) con «Entrar»
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = courses.find((c) => c.id === openId);
  const close = useCallback(() => setOpenId(null), []);
  const open = (c: Item) => (setOpenId(c.id), sounds.pop());
  // Todos los apartados seguidos, sin filtros
  const drawers = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const c of courses) {
      const name = isAppsShelf(c.shelf) ? APPS_SHELF : c.shelf?.trim() || "Biblioteca";
      (m.get(name) ?? m.set(name, []).get(name)!).push(c);
    }
    return [...m].map(([name, items]) => ({ name, items, apps: name === APPS_SHELF })).sort((a, b) => Number(a.apps) - Number(b.apps) || shelfRank(a.name) - shelfRank(b.name));
  }, [courses]);
  return (
    <div className="game-light">
      {/* Las portadas, ya descargadas antes de llegar a ellas (si no, al bajar salen en blanco un segundo) */}
      <WarmImages urls={courses.map((c) => c.cover)} />
      <CourseListMobile next={start?.locked ? undefined : start} groups={drawers} onLocked={open} toolbar={toolbar} />
      <CourseDesk next={start?.locked ? undefined : start} groups={drawers} onOpen={open} toolbar={toolbar} />

      {opened && <CoursePreview key={opened.id} c={opened} onClose={close} />}
    </div>
  );
}
