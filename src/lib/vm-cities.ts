import "server-only";
import { balanceOf } from "./coins";
import { db, tx } from "./db";
import { UserError } from "./errors";
import { dayKey } from "./game";
import { weekKey } from "./quests";
import { rankOf } from "./game-rank";
import { countryName, countryOf, givePack, teamOf } from "./vm";
import { CITIES, CITY_KINDS, cityPrice, FORT_DEFENSE, MARKET_COINS, MARKET_MAX_DAYS, MAX_UNI_PACKS, maxDef, scaled, type CityKind, type TeamId } from "./vm-rules";

/**
 * Ciudades (docs/juego-vuelta-al-mundo.md, 6.4): cuando tu equipo conquista un país, compras ciudades en él.
 * Cada ciudad da su ventaja mientras el país siga siendo de tu equipo; si os lo quitan, queda ocupada.
 */

export const isCityKind = (k: unknown): k is CityKind => typeof k === "string" && (CITY_KINDS as string[]).includes(k);

type Row = { country: string; kind: CityKind; bought_at: string };
const mine = (userId: string) => db.prepare("SELECT country, kind, bought_at FROM vm_cities WHERE user_id = ?").all(userId) as Row[];
const ownerOf = (country: string) => (db.prepare("SELECT team FROM vm_countries WHERE country = ?").get(country) as { team: TeamId } | undefined)?.team ?? null;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** Lo que hay para recoger: monedas de los mercados y sobres de las universidades de esta semana. */
function pending(userId: string, team: TeamId | null) {
  const rows = mine(userId).filter((r) => team && ownerOf(r.country) === team);
  const markets = rows.filter((r) => r.kind === "mercado").length;
  const unis = rows.filter((r) => r.kind === "universidad").length;
  const last = (db.prepare("SELECT day FROM vm_city_claim WHERE user_id = ?").get(userId) as { day: string } | undefined)?.day ?? dayKey();
  const days = Math.min(MARKET_MAX_DAYS, Math.max(0, daysBetween(last, dayKey())));
  const week = weekKey();
  const packsGot = (db.prepare("SELECT COUNT(*) AS n FROM vm_packs WHERE user_id = ? AND source = 'ciudad' AND ref LIKE ?").get(userId, `uni:${week}:%`) as { n: number }).n;
  return { coins: scaled(markets * MARKET_COINS * days, rankOf(userId)) * Number(markets * days > 0), packs: Math.max(0, Math.min(unis, MAX_UNI_PACKS) - packsGot), week, packsGot };
}

export type CityCountry = {
  id: string;
  name: string;
  tier: number;
  defense: number;
  max: number;
  cities: { kind: CityKind; price: number; have: boolean }[];
};

/** Todo lo de la pantalla de ciudades para un jugador. */
export function cityView(userId: string) {
  const team = teamOf(userId);
  const rows = mine(userId);
  const have = new Set(rows.map((r) => `${r.country}:${r.kind}`));
  const countries: CityCountry[] = team
    ? (db.prepare("SELECT country, defense FROM vm_countries WHERE team = ? ORDER BY since").all(team) as { country: string; defense: number | null }[]).map((r) => {
        const t = countryOf(r.country)?.t ?? 1;
        return {
          id: r.country,
          name: countryName(r.country),
          tier: t,
          defense: r.defense ?? 0,
          max: maxDef(r.country, t),
          cities: CITY_KINDS.map((k) => ({ kind: k, price: cityPrice(k, t), have: have.has(`${r.country}:${k}`) })),
        };
      })
    : [];
  // Ciudades tuyas en países que ahora son de otro equipo
  const occupied = rows
    .filter((r) => ownerOf(r.country) !== team)
    .map((r) => ({ country: r.country, name: countryName(r.country), kind: r.kind, by: ownerOf(r.country) }));
  const active = rows.length - occupied.length;
  return { team, countries, occupied, active, pending: pending(userId, team) };
}

/** Comprar una ciudad en un país de tu equipo. */
export function buyCity(userId: string, country: unknown, kind: unknown) {
  if (typeof country !== "string" || !countryOf(country)) throw new UserError("Ese país no existe.");
  if (!isCityKind(kind)) throw new UserError("Esa ciudad no existe.");
  return tx(() => {
    const team = teamOf(userId);
    if (!team || ownerOf(country) !== team) throw new UserError("Solo puedes comprar ciudades en países de tu equipo.");
    if (db.prepare("SELECT 1 FROM vm_cities WHERE user_id = ? AND country = ? AND kind = ?").get(userId, country, kind)) throw new UserError("Ya tienes esa ciudad.");
    const t = countryOf(country)!.t;
    const price = cityPrice(kind, t);
    if (balanceOf(userId) < price) throw new UserError(`Te faltan monedas: cuesta ${price}.`);
    db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'mundo_tienda', ?, ?)").run(
      userId,
      -price,
      `city:${country}:${kind}`,
      `Ciudad: ${CITIES[kind].name} en ${countryName(country)}`,
    );
    db.prepare("INSERT INTO vm_cities (user_id, country, kind) VALUES (?, ?, ?)").run(userId, country, kind);
    // El mercado empieza a contar desde hoy
    if (kind === "mercado") db.prepare("INSERT OR IGNORE INTO vm_city_claim (user_id, day) VALUES (?, ?)").run(userId, dayKey());
    if (kind === "fortaleza") db.prepare("UPDATE vm_countries SET defense = MIN(?, COALESCE(defense, 0) + ?) WHERE country = ?").run(maxDef(country, t), FORT_DEFENSE, country);
    return { price, name: `${CITIES[kind].name} de ${countryName(country)}` };
  });
}

/** Recoger lo de tus ciudades: monedas de los mercados y sobres de las universidades. */
export function claimCities(userId: string) {
  return tx(() => {
    const team = teamOf(userId);
    const p = pending(userId, team);
    if (!p.coins && !p.packs) throw new UserError("Ahora no hay nada que recoger. Vuelve mañana.");
    const today = dayKey();
    if (p.coins)
      db.prepare("INSERT OR IGNORE INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'mundo', ?, 'Tus mercados')").run(userId, p.coins, `mercado:${today}`);
    db.prepare("INSERT INTO vm_city_claim (user_id, day) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET day = excluded.day").run(userId, today);
    for (let i = 0; i < p.packs; i++) givePack(userId, "ciudad", `uni:${p.week}:${p.packsGot + i}`);
    return { coins: p.coins, packs: p.packs };
  });
}
