"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/audit";
import { requireAdmin, requireUser } from "@/lib/auth/auth";
import { balanceOf } from "@/lib/rewards/coins";
import { db } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";
import { limit } from "@/lib/auth/rate-limit";
import { answerStep, currentStep, cutOption, ensureMember, requireUnlock, startAttack, vmTick } from "@/lib/game/vm";
import { buyBundle, buyCharacter, buyCopy, buyExtraAttack, buyPack, buyProtector, giftCopy, markIntros, openOnePack, saveFive, sellCopy, upgrade } from "@/lib/game/vm-cards";
import { isTeam } from "@/lib/game/vm-rules";
import { duoAnswer, duoInvite, duoLeave } from "@/lib/game/vm-duo";
import { buyCity, claimCities } from "@/lib/game/vm-cities";

/**
 * Acciones de «La vuelta al mundo». Cada una comprueba quién llama y si tiene abierto lo que intenta usar.
 * Los resultados los decide siempre el servidor.
 */

const player = async () => {
  const u = await requireUser();
  await limit(u, "game");
  return u;
};
const side = (s: unknown): "a" | "d" => {
  if (s !== "a" && s !== "d") throw new UserError("Partida no válida.");
  return s;
};

async function vmAttackImpl(countryId: string) {
  const user = await player();
  await vmTick();
  const id = await startAttack(user, String(countryId));
  return { id };
}

async function vmStepImpl(attackId: string, s: "a" | "d") {
  const user = await requireUser();
  const step = await currentStep(user, String(attackId), side(s));
  if (step.done) revalidatePath("/juego");
  return step;
}

async function vmAnswerImpl(attackId: string, s: "a" | "d", idx: number, choice: number) {
  const user = await requireUser();
  if (!Number.isInteger(idx) || idx < 0 || idx > 9) throw new UserError("Pregunta no válida.");
  return answerStep(user, String(attackId), side(s), idx, Number.isInteger(choice) ? choice : -1);
}

async function vmCutImpl(attackId: string, s: "a" | "d", idx: number) {
  const user = await requireUser();
  if (!Number.isInteger(idx) || idx < 0 || idx > 9) throw new UserError("Pregunta no válida.");
  return cutOption(user, String(attackId), side(s), idx);
}

async function vmOpenPackImpl() {
  const user = await player();
  await requireUnlock(user, "personajes");
  const drop = await openOnePack(user.id);
  revalidatePath("/juego");
  return { drop, balance: await balanceOf(user.id) };
}

async function vmBuyPackImpl() {
  const user = await player();
  await requireUnlock(user, "tienda");
  await buyPack(user.id);
  revalidatePath("/juego");
  return { balance: await balanceOf(user.id) };
}

async function vmBuyCharacterImpl(cardId: string) {
  const user = await player();
  await requireUnlock(user, "tienda");
  const r = await buyCharacter(user.id, cardId);
  revalidatePath("/juego");
  return { ...r, balance: await balanceOf(user.id) };
}

async function vmBuyBundleImpl(what: "lote" | "oro") {
  const user = await player();
  await requireUnlock(user, "tienda");
  const n = await buyBundle(user.id, what);
  revalidatePath("/juego");
  return { n, balance: await balanceOf(user.id) };
}

async function vmBuyExtraImpl() {
  const user = await player();
  await requireUnlock(user, "tienda");
  if (user.role === "admin") throw new UserError("Los administradores no atacan: solo miran.");
  await buyExtraAttack(user.id);
  revalidatePath("/juego");
  return { balance: await balanceOf(user.id) };
}

async function vmBuyCityImpl(country: string, city: string) {
  const user = await player();
  if (user.role === "admin") throw new UserError("Los administradores no juegan: solo miran.");
  const r = await buyCity(user.id, country, city);
  revalidatePath("/juego");
  return { ...r, balance: await balanceOf(user.id) };
}

async function vmClaimCitiesImpl() {
  const user = await player();
  const r = await claimCities(user.id);
  revalidatePath("/juego");
  return { ...r, balance: await balanceOf(user.id) };
}

async function vmBuyProtectorImpl() {
  const user = await player();
  await requireUnlock(user, "tienda");
  await buyProtector(user.id);
  revalidatePath("/juego");
  return { balance: await balanceOf(user.id) };
}

async function vmSellImpl(cardId: string) {
  const user = await player();
  await requireUnlock(user, "tienda");
  const got = await sellCopy(user.id, String(cardId));
  revalidatePath("/juego");
  return { got, balance: await balanceOf(user.id) };
}

async function vmBuyCopyImpl(cardId: string) {
  const user = await player();
  await requireUnlock(user, "tienda");
  const paid = await buyCopy(user.id, String(cardId));
  revalidatePath("/juego");
  return { paid, balance: await balanceOf(user.id) };
}

async function vmUpgradeImpl(cardId: string) {
  const user = await player();
  await requireUnlock(user, "personajes");
  const level = await upgrade(user.id, String(cardId));
  revalidatePath("/juego");
  return { level, balance: await balanceOf(user.id) };
}

async function vmGiftImpl(toId: string, cardId: string) {
  const user = await player();
  await requireUnlock(user, "social");
  await giftCopy(user.id, String(toId), String(cardId));
  revalidatePath("/juego");
  return true;
}

async function vmSaveFiveImpl(ids: string[]) {
  const user = await player();
  await requireUnlock(user, "personajes");
  await ensureMember(user);
  await saveFive(user.id, ids);
  revalidatePath("/juego");
  return true;
}

async function vmDuoInviteImpl(toId: string) {
  const user = await player();
  await requireUnlock(user, "social");
  await duoInvite(user.id, String(toId));
  revalidatePath("/juego");
  return true;
}

async function vmDuoAnswerImpl(id: number, accept: boolean) {
  const user = await player();
  await requireUnlock(user, "social");
  await duoAnswer(user.id, Number(id), !!accept);
  revalidatePath("/juego");
  return true;
}

async function vmDuoLeaveImpl() {
  const user = await player();
  await duoLeave(user.id);
  revalidatePath("/juego");
  return true;
}

async function vmSeenImpl(unlocks: string[], intros: string[]) {
  const user = await requireUser();
  if (Array.isArray(unlocks) && unlocks.length) {
    const upd = db.prepare("UPDATE vm_unlocks SET seen_at = datetime('now') WHERE user_id = ? AND code = ? AND seen_at IS NULL");
    for (const c of unlocks.slice(0, 20)) if (typeof c === "string") await upd.run(user.id, c);
  }
  await markIntros(user.id, intros);
  return true;
}

// ---------- Administración ----------

async function vmReviewQuestionImpl(id: string, status: "aprobada" | "rechazada" | "pendiente") {
  await requireAdmin();
  if (!["aprobada", "rechazada", "pendiente"].includes(status)) throw new UserError("Estado no válido.");
  await db.prepare("UPDATE game_questions SET status = ?, reviewed_at = datetime('now') WHERE id = ?").run(status, String(id));
  revalidatePath("/juego/admin");
  return true;
}

async function vmReviewManyImpl(ids: string[], status: "aprobada" | "rechazada") {
  await requireAdmin();
  if (!["aprobada", "rechazada"].includes(status) || !Array.isArray(ids)) throw new UserError("Datos no válidos.");
  const upd = db.prepare("UPDATE game_questions SET status = ?, reviewed_at = datetime('now') WHERE id = ? AND status = 'pendiente'");
  let n = 0;
  for (const id of ids.slice(0, 200)) if (typeof id === "string") n += Number((await upd.run(status, id)).changes);
  revalidatePath("/juego/admin");
  return n;
}

async function vmEditQuestionImpl(id: string, question: string, options: string[], correct: number, explanation: string) {
  await requireAdmin();
  const q = String(question ?? "").trim();
  if (q.length < 5 || q.length > 220) throw new UserError("La pregunta debe tener entre 5 y 220 caracteres.");
  if (!Array.isArray(options) || options.length !== 4) throw new UserError("Tiene que haber 4 opciones.");
  const opts = options.map((o) => String(o ?? "").trim());
  if (opts.some((o) => !o || o.length > 90)) throw new UserError("Cada opción debe tener entre 1 y 90 caracteres.");
  if (new Set(opts).size !== 4) throw new UserError("Las 4 opciones deben ser distintas.");
  if (!Number.isInteger(correct) || correct < 0 || correct > 3) throw new UserError("Elige la respuesta correcta.");
  await db.prepare("UPDATE game_questions SET question = ?, options = ?, correct = ?, explanation = ? WHERE id = ?").run(
        q,
        JSON.stringify(opts),
        correct,
        String(explanation ?? "").trim().slice(0, 240),
        String(id),
      );
  revalidatePath("/juego/admin");
  return true;
}

async function vmMoveMemberImpl(userId: string, team: string) {
  const admin = await requireAdmin();
  if (!isTeam(team)) throw new UserError("Ese equipo no existe.");
  const r = await db.prepare("UPDATE vm_members SET team = ? WHERE user_id = ?").run(team, String(userId));
  if (!r.changes) throw new UserError("Esa persona aún no tiene equipo.");
  await audit(admin.id, "admin:vmMoveMember", `${userId} → ${team}`);
  revalidatePath("/juego/admin");
  return true;
}

export async function vmAttack(...a: Parameters<typeof vmAttackImpl>) {
  return guard(vmAttackImpl, a);
}
export async function vmStep(...a: Parameters<typeof vmStepImpl>) {
  return guard(vmStepImpl, a);
}
export async function vmAnswer(...a: Parameters<typeof vmAnswerImpl>) {
  return guard(vmAnswerImpl, a);
}
export async function vmCut(...a: Parameters<typeof vmCutImpl>) {
  return guard(vmCutImpl, a);
}
export async function vmOpenPack(...a: Parameters<typeof vmOpenPackImpl>) {
  return guard(vmOpenPackImpl, a);
}
export async function vmBuyPack(...a: Parameters<typeof vmBuyPackImpl>) {
  return guard(vmBuyPackImpl, a);
}
export async function vmBuyCharacter(...a: Parameters<typeof vmBuyCharacterImpl>) {
  return guard(vmBuyCharacterImpl, a);
}
export async function vmBuyBundle(...a: Parameters<typeof vmBuyBundleImpl>) {
  return guard(vmBuyBundleImpl, a);
}
export async function vmBuyExtra(...a: Parameters<typeof vmBuyExtraImpl>) {
  return guard(vmBuyExtraImpl, a);
}
export async function vmBuyCity(...a: Parameters<typeof vmBuyCityImpl>) {
  return guard(vmBuyCityImpl, a);
}
export async function vmClaimCities(...a: Parameters<typeof vmClaimCitiesImpl>) {
  return guard(vmClaimCitiesImpl, a);
}
export async function vmBuyProtector(...a: Parameters<typeof vmBuyProtectorImpl>) {
  return guard(vmBuyProtectorImpl, a);
}
export async function vmSell(...a: Parameters<typeof vmSellImpl>) {
  return guard(vmSellImpl, a);
}
export async function vmBuyCopy(...a: Parameters<typeof vmBuyCopyImpl>) {
  return guard(vmBuyCopyImpl, a);
}
export async function vmUpgrade(...a: Parameters<typeof vmUpgradeImpl>) {
  return guard(vmUpgradeImpl, a);
}
export async function vmGift(...a: Parameters<typeof vmGiftImpl>) {
  return guard(vmGiftImpl, a);
}
export async function vmSaveFive(...a: Parameters<typeof vmSaveFiveImpl>) {
  return guard(vmSaveFiveImpl, a);
}
export async function vmDuoInvite(...a: Parameters<typeof vmDuoInviteImpl>) {
  return guard(vmDuoInviteImpl, a);
}
export async function vmDuoAnswer(...a: Parameters<typeof vmDuoAnswerImpl>) {
  return guard(vmDuoAnswerImpl, a);
}
export async function vmDuoLeave(...a: Parameters<typeof vmDuoLeaveImpl>) {
  return guard(vmDuoLeaveImpl, a);
}
export async function vmSeen(...a: Parameters<typeof vmSeenImpl>) {
  return guard(vmSeenImpl, a);
}
export async function vmReviewQuestion(...a: Parameters<typeof vmReviewQuestionImpl>) {
  return guard(vmReviewQuestionImpl, a);
}
export async function vmReviewMany(...a: Parameters<typeof vmReviewManyImpl>) {
  return guard(vmReviewManyImpl, a);
}
export async function vmEditQuestion(...a: Parameters<typeof vmEditQuestionImpl>) {
  return guard(vmEditQuestionImpl, a);
}
export async function vmMoveMember(...a: Parameters<typeof vmMoveMemberImpl>) {
  return guard(vmMoveMemberImpl, a);
}
