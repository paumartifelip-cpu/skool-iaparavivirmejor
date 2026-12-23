import Link from "next/link";
import { redirect } from "next/navigation";
import VideoInbox from "@/components/courses/VideoInbox";
import { requireUser } from "@/lib/auth/auth";
import { channelInbox } from "@/lib/courses/inbox";

export const metadata = { title: "Colgar vídeos" };

/** Solo administradores: los últimos vídeos del canal que aún no están en ningún curso, y pegar enlaces. */
export default async function ColgarPage() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/classroom");
  const { modules, videos, error } = await channelInbox();
  return (
    <div className="mx-auto max-w-[860px] pb-16">
      <Link href="/classroom" className="inline-flex min-h-11 items-center text-[16px] text-[#0060c7]">
        ‹ Cursos
      </Link>
      <h1 className="mt-1 text-[32px] font-semibold leading-tight tracking-[-0.03em] sm:text-[40px]">Colgar vídeos</h1>
      <p className="mt-1 text-[17px] text-mute">Elige el curso y pulsa «Colgar». Solo lo ves tú.</p>
      <VideoInbox modules={modules} videos={videos} error={error} />
    </div>
  );
}
