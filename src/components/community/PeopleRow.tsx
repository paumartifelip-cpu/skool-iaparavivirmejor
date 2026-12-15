"use client";

import Link from "next/link";
import { sounds } from "@/lib/core/fx";
import { FRAMES, type FrameId } from "@/lib/game/game-rules";
import { initial } from "@/lib/core/initial";

export type Person = { id: string; name: string; avatar: string | null; frame: string | null; online: boolean };

/** «Ahora en la escuela»: quién ha entrado hoy, como la lista de amigos de la consola. */
export default function PeopleRow({ people, compact = false }: { people: Person[]; compact?: boolean }) {
  if (compact)
    return (
      <div className="flex flex-wrap gap-2.5">
        {people.map((p) => (
          <Link key={p.id} prefetch={false} href={`/members/${p.id}`} title={p.name} className="relative transition hover:scale-110">
            {p.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img loading="lazy" decoding="async" src={p.avatar} alt={p.name} className="h-10 w-10 rounded-full object-cover" />
            ) : (
              <span className="grid h-10 w-10 place-items-center rounded-full bg-[#e8e8ed] font-bold text-ink-2">{initial(p.name)}</span>
            )}
            {p.online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-[#30d158]" />}
          </Link>
        ))}
      </div>
    );
  return (
    <div className="-mx-5 overflow-x-auto px-5 pb-2 pt-2 [scrollbar-width:none]">
      <div className="flex w-max gap-5">
        {people.map((p) => {
          const f = FRAMES[(p.frame ?? "") as FrameId];
          return (
            <Link
              key={p.id}
              prefetch={false} href={`/members/${p.id}`}
              onMouseEnter={() => sounds.pop()}
              className="group flex w-[76px] flex-col items-center gap-1.5 text-center"
            >
              <span
                className="relative block h-[68px] w-[68px] rounded-full transition duration-300 group-hover:scale-110 group-hover:shadow-[0_12px_30px_rgba(0,113,227,.35)]"
                style={{ padding: f ? 4 : 0, background: f?.ring }}
              >
                {p.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img loading="lazy" decoding="async" src={p.avatar} alt="" className="h-full w-full rounded-full object-cover ring-2 ring-white" />
                ) : (
                  <span className="grid h-full w-full place-items-center rounded-full bg-[#e8e8ed] text-[24px] font-bold text-ink-2 ring-2 ring-white">
                    {initial(p.name)}
                  </span>
                )}
                {p.online && <span className="absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full border-[3px] border-white bg-[#30d158]" />}
              </span>
              <span className="w-full truncate text-[12px] font-medium text-ink-2">{p.name.split(" ")[0]}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
