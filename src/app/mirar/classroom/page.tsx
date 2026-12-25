import CourseConsole from "@/components/courses/CourseConsole";
import { cursos } from "@/lib/mirar/datos";

/** Todos los cursos, con su candado: se ve de qué va cada uno, pero no se entra. */
export default async function Page() {
  return <CourseConsole courses={await cursos()} toolbar={null} />;
}
