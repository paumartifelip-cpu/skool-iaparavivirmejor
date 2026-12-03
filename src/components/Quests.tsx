import { requireUser } from "@/lib/auth";
import { dailyState, weeklyState } from "@/lib/quests";
import QuestsPanel from "./QuestsPanel";

/** Panel de misiones con los datos del usuario actual. */
export default async function Quests({ compact }: { compact?: boolean }) {
  const user = await requireUser();
  const daily = dailyState(user.id);
  const weekly = weeklyState(user.id);
  return <QuestsPanel key={`${daily.day}-${daily.quests.map((q) => q.done).join()}-${weekly.quest.done}`} daily={daily} weekly={weekly} compact={compact} />;
}
