import CalendarView from "@/components/calendar/CalendarView";
import { requireUser } from "@/lib/auth";
import { listEvents } from "@/lib/social";

export default async function CalendarPage() {
  const user = await requireUser();
  return (
    <CalendarView events={listEvents()} isAdmin={user.role === "admin"} />
  );
}
