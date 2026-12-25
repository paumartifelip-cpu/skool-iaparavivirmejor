import CalendarView from "@/components/calendar/CalendarView";
import { nextClassPreview } from "@/lib/community/next-class";
import { clases } from "@/lib/mirar/datos";

export default async function Page() {
  const events = await clases();
  return <CalendarView events={events} isAdmin={false} empty={!nextClassPreview(events, "Europe/Madrid")} />;
}
