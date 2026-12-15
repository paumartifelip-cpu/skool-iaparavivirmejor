import Link from "next/link";
import { FRAMES, type FrameId } from "@/lib/game/game-rules";
import { levelName } from "@/lib/rewards/levels";
import { initial } from "@/lib/core/initial";

/** Foto de perfil redonda con el nivel en una insignia (como en Skool). */
export default function Avatar({
  user,
  size = 40,
  level,
  online,
  link = true,
  frame,
}: {
  user: { id?: string; name: string; avatar: string | null; frame?: string | null };
  frame?: string | null;
  size?: number;
  level?: number;
  online?: boolean;
  link?: boolean;
}) {
  // Marco (del pasaporte o de la tienda): un aro de color alrededor de la foto.
  const f = FRAMES[(frame ?? user.frame ?? "") as FrameId];
  const inner = (
    <span
      className="relative inline-block shrink-0 rounded-full"
      style={{ width: size, height: size, ...(f ? { padding: Math.max(2, size * 0.07), background: f.ring } : {}) }}
      title={f?.name}
    >
      {user.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img loading="lazy" decoding="async" src={user.avatar} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        <span
          className="grid h-full w-full place-items-center rounded-full bg-[#ececf0] font-bold text-ink-2"
          style={{ fontSize: size * 0.42 }}
        >
          {initial(user.name)}
        </span>
      )}
      {level !== undefined && (
        <span
          className="absolute -bottom-1 -right-1 grid place-items-center rounded-full border-2 border-white bg-[#0071e3] font-bold text-white"
          style={{ width: Math.max(18, size * 0.45), height: Math.max(18, size * 0.45), fontSize: Math.max(10, size * 0.25) }}
          title={levelName(level)}
        >
          {level}
        </span>
      )}
      {online && <span className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-white bg-[#22c55e]" title="Conectado" />}
    </span>
  );
  return link && user.id ? <Link prefetch={false} href={`/members/${user.id}`}>{inner}</Link> : inner;
}
