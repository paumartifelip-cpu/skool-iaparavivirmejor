import AlbumView from "@/components/rewards/AlbumView";
import { album, LUCIA } from "@/lib/mirar/datos";

export default async function Page() {
  return <AlbumView cards={await album()} ownerName={LUCIA.name} isMe isAdmin={false} balance={LUCIA.coins} baseUrl="" />;
}
