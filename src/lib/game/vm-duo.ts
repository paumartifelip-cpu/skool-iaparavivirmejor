import "server-only";
import { db, tx } from "@/lib/core/db";
import { UserError } from "@/lib/core/errors";
import { dayKey } from "@/lib/game/game";
import { teamOf } from "@/lib/game/vm";

/**
 * Racha compartida (7): invitas a un compañero de tu equipo y él acepta.
 * Sube cada día que los dos habéis hecho al menos una lección o un ataque. Si uno falla, se rompe para los dos.
 */

type Duo = { id: number; a: string; b: string; status: string; since: string };

const activeOf = async (userId: string) =>
  await db.prepare("SELECT * FROM vm_duos WHERE (a = ? OR b = ?) AND status = 'activa' LIMIT 1").get(userId, userId) as Duo | undefined;

/** Días (de España) en que hizo una lección o un ataque, de los últimos 400. */
async function playedDays(userId: string): Promise<Set<string>> {
  const att = await db.prepare("SELECT DISTINCT day FROM vm_attacks WHERE user_id = ? ORDER BY day DESC LIMIT 400").all(userId) as { day: string }[];
  const les = await db.prepare("SELECT completed_at FROM lesson_progress WHERE user_id = ? ORDER BY completed_at DESC LIMIT 1000").all(userId) as { completed_at: string }[];
  const out = new Set(att.map((r) => r.day));
  for (const l of les) out.add(dayKey(new Date(l.completed_at.replace(" ", "T") + "Z")));
  return out;
}

const minus = (day: string, n: number) => new Date(Date.parse(day + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10);

/** La racha de la pareja: días seguidos (hasta hoy o ayer) en que han jugado los dos, desde que empezó. */
async function duoStreak(d: Duo) {
  const A = await playedDays(d.a);
  const B = await playedDays(d.b);
  const start = dayKey(new Date(d.since.replace(" ", "T") + "Z"));
  const today = dayKey();
  const both = (day: string) => A.has(day) && B.has(day);
  let day = both(today) ? today : minus(today, 1);
  let n = 0;
  while (day >= start && both(day)) {
    n++;
    day = minus(day, 1);
  }
  return { days: n, todayA: A.has(today), todayB: B.has(today) };
}

export async function duoState(userId: string) {
  const name = async (id: string) => (await db.prepare("SELECT name FROM users WHERE id = ?").get(id) as { name: string } | undefined)?.name ?? "Tu compañero";
  // Las tres posibilidades a la vez: casi nunca hay nada, y así se pregunta una sola vez.
  const [act, inv, sent] = await Promise.all([
    activeOf(userId),
    db.prepare("SELECT * FROM vm_duos WHERE b = ? AND status = 'invitado' ORDER BY id DESC LIMIT 1").get(userId) as Promise<Duo | undefined>,
    db.prepare("SELECT * FROM vm_duos WHERE a = ? AND status = 'invitado' ORDER BY id DESC LIMIT 1").get(userId) as Promise<Duo | undefined>,
  ]);
  if (act) {
    const other = act.a === userId ? act.b : act.a;
    const [s, who] = await Promise.all([duoStreak(act), name(other)]);
    return { kind: "activa" as const, with: who, days: s.days, me: act.a === userId ? s.todayA : s.todayB, them: act.a === userId ? s.todayB : s.todayA };
  }
  if (inv) return { kind: "invitacion" as const, id: inv.id, from: await name(inv.a) };
  if (sent) return { kind: "enviada" as const, to: await name(sent.b) };
  return { kind: "nada" as const };
}

export async function duoInvite(userId: string, toId: string) {
  await tx(async () => {
        const team = await teamOf(userId);
        if (!team || await teamOf(toId) !== team || toId === userId) throw new UserError("Solo puedes invitar a un compañero de tu equipo.");
        if (await activeOf(userId)) throw new UserError("Ya tienes una racha compartida. Déjala antes de empezar otra.");
        if (await activeOf(toId)) throw new UserError("Esa persona ya tiene una racha compartida.");
        // Ya le ha invitado y está esperando: pulsar otra vez no manda otra invitación ni otro aviso
        if (await db.prepare("SELECT 1 FROM vm_duos WHERE a = ? AND b = ? AND status = 'invitado'").get(userId, toId)) return;
        await db.prepare("UPDATE vm_duos SET status = 'terminada' WHERE a = ? AND status = 'invitado'").run(userId);
        await db.prepare("INSERT INTO vm_duos (a, b) VALUES (?, ?)").run(userId, toId);
        await db.prepare("INSERT INTO game_notices (user_id, code, emoji, title, text, href) VALUES (?, ?, '🔥', ?, '', '/juego') ON CONFLICT DO NOTHING").run(
                toId,
                `vm:duo:${userId}:${new Date().toISOString().slice(0, 10)}`, // como mucho un aviso al día de la misma persona
                `${(await db.prepare("SELECT name FROM users WHERE id = ?").get(userId) as { name: string }).name} quiere hacer racha contigo`,
              );
      }, "vm");
}

export async function duoAnswer(userId: string, id: number, accept: boolean) {
  await tx(async () => {
        const inv = await db.prepare("SELECT * FROM vm_duos WHERE id = ? AND b = ? AND status = 'invitado'").get(id, userId) as Duo | undefined;
        if (!inv) throw new UserError("Esa invitación ya no existe.");
        if (!accept) {
          await db.prepare("UPDATE vm_duos SET status = 'terminada' WHERE id = ?").run(id);
          return;
        }
        if (await activeOf(userId) || await activeOf(inv.a)) throw new UserError("Uno de los dos ya tiene una racha compartida.");
        if (await teamOf(inv.a) !== await teamOf(userId)) throw new UserError("Ya no estáis en el mismo equipo.");
        await db.prepare("UPDATE vm_duos SET status = 'activa', since = datetime('now') WHERE id = ?").run(id);
        // Las demás invitaciones de los dos ya no valen
        await db.prepare("UPDATE vm_duos SET status = 'terminada' WHERE status = 'invitado' AND id <> ? AND (a IN (?, ?) OR b IN (?, ?))").run(id, userId, inv.a, userId, inv.a);
      }, "vm");
}

export async function duoLeave(userId: string) {
  await db.prepare("UPDATE vm_duos SET status = 'terminada' WHERE (a = ? OR b = ?) AND status IN ('activa', 'invitado')").run(userId, userId);
}
