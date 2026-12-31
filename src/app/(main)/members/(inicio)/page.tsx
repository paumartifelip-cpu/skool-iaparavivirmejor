import MembersSwitch from "@/components/members/MembersSwitch";
import MemberList from "@/components/members/MemberList";
import { trioWaiting } from "@/lib/billing/trio";
import { requireUser } from "@/lib/auth/auth";
import { levelFor, levelName } from "@/lib/rewards/levels";
import { formatDate } from "@/lib/core/site";
import { isOnline, listMembers, memberBilling, memberEmails, timeAgo } from "@/lib/community/social";

export default async function MembersPage() {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const [emails, billing, trios] = isAdmin ? await Promise.all([memberEmails(), memberBilling(), trioWaiting()]) : [null, null, 0];
  const members = (await listMembers()).map((m) => ({
    id: m.id,
    name: m.name,
    email: emails?.get(m.id) ?? null,
    pay: billing?.get(m.id) ?? null,
    role: m.role,
    avatar: m.avatar,
    bio: m.bio,
    location: m.location,
    level: levelFor(m.points),
    levelName: levelName(levelFor(m.points)),
    frame: m.frame,
    online: isOnline(m.last_seen_at),
    joined: formatDate(m.created_at),
    seen: m.last_seen_at ? timeAgo(m.last_seen_at) : null,
  }));
  return (
    <>
      <MemberList members={members} isAdmin={isAdmin} meId={user.id} trios={trios} switcher={<MembersSwitch on="list" />} />
    </>
  );
}
