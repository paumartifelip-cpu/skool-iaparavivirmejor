import { notFound } from "next/navigation";
import AlbumView from "@/components/rewards/AlbumView";
import { requireUser } from "@/lib/auth/auth";
import { getAlbum } from "@/lib/rewards/cards";
import { db } from "@/lib/core/db";
import { balanceOf } from "@/lib/rewards/coins";
import { formatDate, siteUrl } from "@/lib/core/site";
import { albumPending } from "@/lib/game/vm-album";

export default async function AlbumPage({ userId }: { userId?: string }) {
  const me = await requireUser();
  const ownerId = userId ?? me.id;
  // Tu propio álbum ya sabe de quién es; y las cartas se van pidiendo a la vez
  void getAlbum(ownerId).catch(() => {});
  const owner = ownerId === me.id ? { id: me.id, name: me.name } : ((await db.prepare("SELECT id, name FROM users WHERE id = ?").get(ownerId)) as { id: string; name: string } | undefined);
  if (!owner) notFound();
  const isMe = owner.id === me.id;
  // Todo a la vez (antes, uno detrás de otro)
  const [album, balance, coins, baseUrl] = await Promise.all([
    getAlbum(owner.id),
    isMe ? balanceOf(me.id) : Promise.resolve(0),
    isMe ? albumPending(me.id) : Promise.resolve(null),
    siteUrl(),
  ]);
  const cards = album.map(({ unlocked_at, earned_at, ...c }) => ({
    ...c,
    earned: !!earned_at,
    holo_at: undefined, // el cromo dorado ya no existe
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
