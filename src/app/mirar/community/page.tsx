import PostCard from "@/components/community/PostCard";
import PostComposer from "@/components/community/PostComposer";
import MobileHead, { DeskHead } from "@/components/ui/MobileHead";
import { LUCIA, publicaciones } from "@/lib/mirar/datos";

/** La comunidad con mensajes inventados (los de verdad son solo para los alumnos). */
export default function Page() {
  return (
    <div data-cerrado className="game-light mx-auto max-w-[760px] space-y-5 max-sm:space-y-3">
      <div className="pc-show-block px-1 sm:hidden">
        <MobileHead eyebrow="Tus compañeros," title="Comunidad" />
        <DeskHead eyebrow="Tus compañeros," title="Comunidad" />
        <p className="rounded-[20px] bg-white px-4 py-3 text-[16px] leading-snug text-[#4a5163]">Mensajes de ejemplo. Los de verdad solo los ven los alumnos.</p>
      </div>
      <PostComposer user={{ name: LUCIA.name, avatar: null }} categories={[]} isAdmin={false} />
      {publicaciones().map((p) => (
        <PostCard key={p.id} post={p} viewerId={LUCIA.id} commenters={[]} />
      ))}
      <div aria-hidden className="h-10 sm:hidden" />
    </div>
  );
}
