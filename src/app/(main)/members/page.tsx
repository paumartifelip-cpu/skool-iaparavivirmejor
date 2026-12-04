import MembersSwitch from "@/components/members/MembersSwitch";
import MemberList from "@/components/members/MemberList";
import { requireUser } from "@/lib/auth";
import { getCommunity } from "@/lib/queries";
import { levelFor, parseLevelNames } from "@/lib/levels";
import { formatDate } from "@/lib/site";
import { isOnline, listMembers, memberEmails, timeAgo } from "@/lib/social";

export default async function MembersPage() {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const emails = isAdmin ? memberEmails() : null;
  const names = parseLevelNames(getCommunity().level_names);
  const members = listMembers().map((m) => ({
    id: m.id,
    name: m.name,
    email: emails?.get(m.id) ?? null,
    role: m.role,
    avatar: m.avatar,
    bio: m.bio,
    location: m.location,
    level: levelFor(m.points),
    levelName: names[levelFor(m.points) - 1] ?? null,
    frame: m.frame,
    online: isOnline(m.last_seen_at),
    joined: formatDate(m.created_at),
    seen: m.last_seen_at ? timeAgo(m.last_seen_at) : null,
  }));
  return (
    <MemberList members={members} isAdmin={isAdmin} meId={user.id} switcher={<MembersSwitch on="list" />} />
  );
}
