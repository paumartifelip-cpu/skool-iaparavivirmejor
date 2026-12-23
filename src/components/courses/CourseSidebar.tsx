"use client";

import dynamic from "next/dynamic";
import SidebarTree, { STILL, type SidebarProps } from "./CourseSidebarTree";

// Arrastrar para ordenar solo lo usa el administrador: los alumnos no se descargan ese código
const AdminTree = dynamic(() => import("./CourseSidebarAdmin"));

/** Índice del curso. */
export default function CourseSidebar(props: SidebarProps) {
  return props.isAdmin ? <AdminTree {...props} /> : <SidebarTree {...props} kit={STILL} />;
}
