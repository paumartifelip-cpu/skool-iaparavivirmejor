import CalendarView from "@/components/calendar/CalendarView";
import { requireUser } from "@/lib/auth/auth";
import { nextMondayClass } from "@/lib/courses/monday-class";
import { listEvents } from "@/lib/community/social";

export default async function CalendarPage() {
  const user = await requireUser();
  return (
    <CalendarView
      events={await listEvents()}
      isAdmin={user.role === "admin"}
      // Para el botón «Clase del lunes» (solo lo ve el administrador)
      mondayClass={user.role === "admin" ? nextMondayClass().toISOString() : undefined}
    />
  );
}
