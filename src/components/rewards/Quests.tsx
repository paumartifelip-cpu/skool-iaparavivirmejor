import { requireUser } from "@/lib/auth/auth";
import { dailyState, weeklyState } from "@/lib/rewards/quests";
import QuestsPanel from "@/components/rewards/QuestsPanel";

/** Panel de misiones con los datos del usuario actual. */
export default async function Quests({ compact }: { compact?: boolean }) {
  const user = await requireUser();
  const [daily, weekly] = await Promise.all([dailyState(user.id), weeklyState(user.id)]);
  return <QuestsPanel key={`${daily.day}-${daily.quests.map((q) => q.done).join()}-${weekly.quest.done}`} daily={daily} weekly={weekly} compact={compact} />;
}
