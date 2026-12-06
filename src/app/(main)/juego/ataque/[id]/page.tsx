import { notFound } from "next/navigation";
import VmResult from "@/components/vm/VmResult";
import VmRun from "@/components/vm/VmRun";
import { requireUser } from "@/lib/auth/auth";
import { serverTime } from "@/lib/rewards/coins";
import { db } from "@/lib/core/db";
import { attackSummary, getAttack, teamOf, vmTick } from "@/lib/game/vm";
import { flag } from "@/lib/game/world-rules";

export const metadata = { title: "Ataque" };

/** Un ataque: responder sus preguntas y, al acabar, ver cómo ha ido. */
export default async function AtaquePage({ params }: PageProps<"/juego/ataque/[id]">) {
  const user = await requireUser();
  await vmTick();
  const a = await getAttack((await params).id);
  if (!a) notFound();
  const mine = a.user_id === user.id;
  const team = await teamOf(user.id);
  if (!mine && user.role !== "admin" && team !== a.team && team !== a.defender_team) notFound();
  const s = await attackSummary(a);
  if (mine && a.status === "jugando") {
    const resumed = !!await db.prepare("SELECT 1 FROM vm_answers WHERE attack_id = ? AND side = 'a'").get(a.id);
    const sub = a.kind === "guiado" ? "Tu primer ataque · 3 preguntas" : a.kind === "reto" ? "Reto · 5 preguntas" : "País libre · 5 preguntas";
    return <VmRun attackId={a.id} side="a" title={`${flag(a.country)} ${s.countryName}`} subtitle={sub} resumed={resumed} />;
  }
  return <VmResult now={serverTime()} s={s} viewer={mine ? "a" : a.def_by === user.id ? "d" : "otro"} />;
}
