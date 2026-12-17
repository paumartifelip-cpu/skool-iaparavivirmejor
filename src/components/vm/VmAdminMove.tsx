"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { vmMoveMember } from "@/lib/core/client-actions";
import { TEAMS, TEAM_IDS, type TeamId } from "@/lib/game/vm-rules";

/** Cambiar a alguien de equipo (queda apuntado en el registro de actividad). */
export default function VmAdminMove({ userId, team }: { userId: string; team: TeamId }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <select
      defaultValue={team}
      disabled={pending}
      onChange={(e) => {
        const t = e.target.value;
        if (!confirm(`¿Cambiar a esta persona al equipo ${TEAMS[t as TeamId].name}?`)) {
          e.target.value = team;
          return;
        }
        start(async () => {
          try {
            await vmMoveMember(userId, t);
            router.refresh();
          } catch (err) {
            alert((err as Error).message);
          }
        });
      }}
      className="rounded-full bg-[#eef4fb] px-3 py-1.5 text-[15px] font-semibold text-[#14161f] ring-1 ring-black/10"
      aria-label="Cambiar de equipo"
    >
      {TEAM_IDS.map((t) => (
        <option key={t} value={t}>
          {TEAMS[t].name}
        </option>
      ))}
    </select>
  );
}
