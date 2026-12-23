import CalendarView from "@/components/calendar/CalendarView";
import { requireUser } from "@/lib/auth/auth";
import { nextMondayClass } from "@/lib/courses/monday-class";
import { listEvents } from "@/lib/community/social";
import { cookies } from "next/headers";
import { nextClassPreview, validTimeZone } from "@/lib/community/next-class";

export default async function CalendarPage() {
  const user = await requireUser();
  const events = await listEvents();
  // Con la zona horaria del alumno (la guarda su navegador), la próxima clase sale pintada desde el principio
  const tz = validTimeZone((await cookies()).get("tz")?.value);
  return (
    <CalendarView
      events={events}
      preview={tz ? nextClassPreview(events, tz) : null}
      empty={!nextClassPreview(events, tz ?? "Europe/Madrid")}
      isAdmin={user.role === "admin"}
      // Para el botón «Clase del lunes» (solo lo ve el administrador)
      mondayClass={user.role === "admin" ? nextMondayClass().toISOString() : undefined}
    />
  );
}
