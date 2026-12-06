import { notFound } from "next/navigation";
import VmResult from "@/components/vm/VmResult";
import VmRun from "@/components/vm/VmRun";
import { requireUser } from "@/lib/auth/auth";
import { serverTime } from "@/lib/rewards/coins";
import { db } from "@/lib/core/db";
import { attackSummary, getAttack, myDefenses, teamOf, vmTick } from "@/lib/game/vm";
import { flag } from "@/lib/game/world-rules";

export const metadata = { title: "Defender" };

/** Defender un país: las mismas 5 preguntas que respondió el atacante. Gana quien saque más puntos; si empatan, el defensor. */
export default async function DefenderPage({ params }: PageProps<"/juego/defender/[id]">) {
  const user = await requireUser();
  await vmTick();
  const a = await getAttack((await params).id);
  if (!a) notFound();
  const team = await teamOf(user.id);
  if (user.role !== "admin" && team !== a.defender_team && a.user_id !== user.id) notFound();
  const s = await attackSummary(a);
  const canDefend = a.status === "esperando" && (await myDefenses(user)).some((d) => d.id === a.id);
  if (canDefend) {
    const resumed = !!await db.prepare("SELECT 1 FROM vm_answers WHERE attack_id = ? AND side = 'd'").get(a.id);
    return (
      <VmRun
        attackId={a.id}
        side="d"
        title={`Defiende ${flag(a.country)} ${s.countryName}`}
        subtitle={`${s.attacker ?? "Alguien"} ha sacado ${s.score ?? 0} puntos · supéralo`}
        resumed={resumed}
      />
    );
  }
  return <VmResult now={serverTime()} s={s} viewer={a.def_by === user.id ? "d" : a.user_id === user.id ? "a" : "otro"} />;
}
