import AlbumPage from "../AlbumPage";

export default async function Page({ params }: PageProps<"/album/[userId]">) {
  return <AlbumPage userId={(await params).userId} />;
}
