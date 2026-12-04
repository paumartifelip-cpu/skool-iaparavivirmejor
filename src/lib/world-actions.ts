"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireUser } from "./auth";
import { balanceOf } from "./coins";
import { db, tx } from "./db";
import { guard, UserError } from "./errors";
import { gangIdOf } from "./gangs";
import { limit } from "./rate-limit";
import { collectTribute, countryById, gangLessons7d, myEmpire, owners, treasuryOf } from "./world";
import { BASE_PRICE, conquestPrice, defenseFor, MAX_DONATION, MIN_DONATION, REFUND, REVENGE_HOURS } from "./world-rules";

/**
 * El mundo: aportar monedas al tesoro de tu pandilla y conquistar países con él.
 * Precios, defensas y tesoro los calcula siempre el servidor, dentro de una transacción.
 */

const player = async () => {
  const u = await requireUser();
  limit(u, "game");
  return u;
};

const ref = () => `${Date.now()}-${randomBytes(4).toString("hex")}`;

async function donateImpl(amount: number) {
  const user = await player();
  const gang = gangIdOf(user.id);
  if (!gang) throw new UserError("Primero únete a una pandilla o crea la tuya.");
  if (!Number.isInteger(amount) || amount < MIN_DONATION || amount > MAX_DONATION)
    throw new UserError(`Puedes aportar entre ${MIN_DONATION} y ${MAX_DONATION} monedas.`);
  tx(() => {
    if (balanceOf(user.id) < amount) throw new UserError("No tienes tantas monedas.");
    const r = ref();
    db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'aporte', ?, 'Tesoro de la pandilla')").run(user.id, -amount, r);
    db.prepare("INSERT INTO gang_ledger (gang_id, user_id, amount, kind, ref, note) VALUES (?, ?, ?, 'aporte', ?, 'Aporte')").run(gang, user.id, amount, r);
  });
  revalidatePath("/juego/mundo");
  return { treasury: treasuryOf(gang), balance: balanceOf(user.id) };
}

async function conquerImpl(countryId: string) {
  const user = await player();
  const gang = gangIdOf(user.id);
  if (!gang) throw new UserError("Para conquistar países necesitas una pandilla.");
  const country = countryById(countryId);
  if (!country) throw new UserError("Ese país no existe.");

  const result = tx(() => {
    collectTribute(gang);
    const own = owners();
    const cur = own.get(country.id);
    if (cur?.gang_id === gang) throw new UserError("Ese país ya es vuestro.");
    const emp = myEmpire(gang);
    if (emp.count >= emp.max) throw new UserError(`Vuestra pandilla puede tener ${emp.max} países a la vez. Sed más para tener más.`);

    let defense = 0;
    let revenge = false;
    if (cur) {
      const lessons = gangLessons7d().get(cur.gang_id) ?? 0;
      if (cur.capital && lessons > 0) throw new UserError("Es su capital: no se puede quitar mientras su pandilla siga aprendiendo.");
      defense = defenseFor(lessons);
      revenge = !!db
        .prepare("SELECT 1 FROM world_log WHERE country = ? AND from_gang = ? AND at >= datetime('now', ?)")
        .get(country.id, gang, `-${REVENGE_HOURS} hours`);
    }
    const price = conquestPrice(country.t, defense, revenge);
    if (treasuryOf(gang) < price) throw new UserError(`Al tesoro le faltan monedas: cuesta ${price}.`);

    const r = ref();
    const first = emp.count === 0;
    db.prepare("INSERT INTO gang_ledger (gang_id, user_id, amount, kind, ref, note) VALUES (?, ?, ?, 'conquista', ?, ?)").run(
      gang,
      user.id,
      -price,
      `${country.id}:${r}`,
      `Conquista de ${country.name}`,
    );
    if (cur) {
      // Quien lo pierde recupera la mitad del precio base y recibe aviso
      const back = Math.floor(BASE_PRICE[country.t] * REFUND);
      db.prepare("INSERT INTO gang_ledger (gang_id, amount, kind, ref, note) VALUES (?, ?, 'reembolso', ?, ?)").run(
        cur.gang_id,
        back,
        `${country.id}:${r}`,
        `Os quitaron ${country.name}`,
      );
      const victims = db.prepare("SELECT user_id FROM gang_members WHERE gang_id = ?").all(cur.gang_id) as { user_id: string }[];
      const notice = db.prepare(
        "INSERT OR IGNORE INTO game_notices (user_id, code, emoji, title, text, href) VALUES (?, ?, '😱', ?, ?, '/juego/mundo')",
      );
      for (const v of victims)
        notice.run(v.user_id, `lost:${country.id}:${r}`, `¡Os han quitado ${country.name}!`, `Recuperáis ${back} monedas en el tesoro. Tenéis ${REVENGE_HOURS} h para reconquistarlo con descuento.`);
      // Si era su capital, deja de serlo; y la conquista no es capital del nuevo dueño salvo que sea su primer país
      db.prepare("UPDATE world_owners SET gang_id = ?, paid = ?, capital = ?, since = datetime('now'), tribute_at = datetime('now') WHERE country = ?").run(
        gang,
        price,
        first ? 1 : 0,
        country.id,
      );
    } else {
      db.prepare("INSERT INTO world_owners (country, gang_id, paid, capital) VALUES (?, ?, ?, ?)").run(country.id, gang, price, first ? 1 : 0);
    }
    db.prepare("INSERT INTO world_log (country, gang_id, from_gang, user_id, price) VALUES (?, ?, ?, ?, ?)").run(country.id, gang, cur?.gang_id ?? null, user.id, price);
    return { price, capital: first, from: cur?.gang_id ?? null };
  });
  revalidatePath("/juego/mundo");
  return { ...result, country: country.name, treasury: treasuryOf(gang) };
}

export async function donate(...args: Parameters<typeof donateImpl>) {
  return guard(donateImpl, args);
}
export async function conquer(...args: Parameters<typeof conquerImpl>) {
  return guard(conquerImpl, args);
}
