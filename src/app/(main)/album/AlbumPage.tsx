import { notFound } from "next/navigation";
import AlbumView from "@/components/rewards/AlbumView";
import { requireUser } from "@/lib/auth/auth";
import { getAlbum } from "@/lib/rewards/cards";
import { db } from "@/lib/core/db";
import { allTestStatus } from "@/lib/rewards/holo";
import { balanceOf } from "@/lib/rewards/coins";
import { formatDate, siteUrl } from "@/lib/core/site";
import { albumPending } from "@/lib/game/vm-album";

export default async function AlbumPage({ userId }: { userId?: string }) {
  const me = await requireUser();
  const ownerId = userId ?? me.id;
  const owner = await db.prepare("SELECT id, name FROM users WHERE id = ?").get(ownerId) as { id: string; name: string } | undefined;
  if (!owner) notFound();
  const isMe = owner.id === me.id;
  // Todo a la vez (antes, uno detrás de otro)
  const [tests, album, balance, coins, baseUrl] = await Promise.all([
    allTestStatus(owner.id),
    getAlbum(owner.id),
    isMe ? balanceOf(me.id) : Promise.resolve(0),
    isMe ? albumPending(me.id) : Promise.resolve(null),
    siteUrl(),
  ]);
  const cards = album.map(({ unlocked_at, holo_at, earned_at, ...c }) => ({
    ...c,
    earned: !!earned_at,
    holo: !!holo_at,
    tests: c.course_id ? tests[c.course_id]?.tests ?? 0 : 0,
    tests_passed: c.course_id ? tests[c.course_id]?.passed ?? 0 : 0,
    unlocked_date: unlocked_at ? formatDate(unlocked_at) : null,
  }));
  return (
    <AlbumView
      cards={cards}
      ownerName={owner.name}
      isMe={isMe}
      isAdmin={me.role === "admin"}
      balance={balance}
      coins={coins}
      baseUrl={baseUrl}
    />
  );
}
