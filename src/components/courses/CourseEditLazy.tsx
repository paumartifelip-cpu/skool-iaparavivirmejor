"use client";

import dynamic from "next/dynamic";

// Lo que solo usa el administrador, en trozos aparte: los alumnos no se lo descargan
export const CourseGrid = dynamic(() => import("./CourseGrid"));
export const LessonInlineEditor = dynamic(() => import("./LessonInlineEditor"));
export const QuizEditor = dynamic(() => import("./QuizEditor"));
