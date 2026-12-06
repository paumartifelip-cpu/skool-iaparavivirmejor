import "server-only";
import { balanceOf } from "@/lib/rewards/coins";
import { db, tx } from "@/lib/core/db";
import { UserError } from "@/lib/core/errors";
import { dayKey } from "@/lib/game/game";
import { countryName, countryOf, scaleNow, teamOf } from "@/lib/game/vm";
import { citiesOf } from "@/lib/game/vm-city-names";
import { CITY_MAX_DAYS, cityCoins, cityPrice, maxDef, type TeamId } from "@/lib/game/vm-rules";

/**
 * Ciudades (docs/juego-vuelta-al-mundo.md, 6.4): cuando tu equipo conquista un país, compras sus ciudades (1 o 2).
 * Cada ciudad te da monedas cada día mientras el país siga siendo de tu equipo; si os lo quitan, queda ocupada.
 * En la tabla vm_cities, la columna `kind` guarda el nombre de la ciudad.
 */

type Row = { country: string; kind: string };
const mine = async (userId: string) => await db.prepare("SELECT country, kind FROM vm_cities WHERE user_id = ?").all(userId) as Row[];
/** Quién tiene cada país (una sola consulta para todos). */
async function owners(): Promise<Map<string, TeamId>> {
  const rows = (await db.prepare("SELECT country, team FROM vm_countries").all()) as { country: string; team: TeamId }[];
  return new Map(rows.map((r) => [r.country, r.team]));
}
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const tierOf = (country: string) => countryOf(country)?.t ?? 1;
const coinsOf = (r: Row) => cityCoins(tierOf(r.country), Math.max(0, citiesOf(r.country).indexOf(r.kind)));

/** Lo que hay para recoger: lo de cada ciudad que funciona, por los días desde la última vez (como mucho 3). */
async function pending(userId: string, team: TeamId | null) {
  const own = await owners();
  const perDay = (await mine(userId))
    .filter((r) => team && own.get(r.country) === team)
    .reduce((n, r) => n + coinsOf(r), 0);
  const last = (await db.prepare("SELECT day FROM vm_city_claim WHERE user_id = ?").get(userId) as { day: string } | undefined)?.day ?? dayKey();
  const days = Math.min(CITY_MAX_DAYS, Math.max(0, daysBetween(last, dayKey())));
  return { perDay, coins: perDay * days };
}

export type CityCountry = {
  id: string;
  name: string;
  defense: number;
  max: number;
  cities: { name: string; price: number; coins: number; have: boolean }[];
};

/** Todo lo de la pantalla de ciudades para un jugador. */
export async function cityView(userId: string) {
  const team = await teamOf(userId);
  const rows = await mine(userId);
  const have = new Set(rows.map((r) => `${r.country}:${r.kind}`));
  const scale = await scaleNow();
  const countries: CityCountry[] = team
    ? (await db.prepare("SELECT country, defense FROM vm_countries WHERE team = ? ORDER BY since").all(team) as { country: string; defense: number | null }[]).map((r) => {
        const t = tierOf(r.country);
        return {
          id: r.country,
          name: countryName(r.country),
          defense: r.defense ?? 0,
          max: maxDef(r.country, t, scale),
          cities: citiesOf(r.country).map((name, i) => ({ name, price: cityPrice(t, i), coins: cityCoins(t, i), have: have.has(`${r.country}:${name}`) })),
        };
      })
    : [];
  // Ciudades tuyas en países que ahora son de otro equipo
  const own = await owners();
  const occupied = rows
    .filter((r) => (own.get(r.country) ?? null) !== team)
    .map((r) => ({ country: r.country, name: r.kind, countryName: countryName(r.country), by: own.get(r.country) ?? null }));
  const active = rows.length - occupied.length;
  return { team, countries, occupied, active, pending: await pending(userId, team) };
}

/** Comprar una ciudad de un país de tu equipo. */
export function buyCity(userId: string, country: unknown, city: unknown) {
  if (typeof country !== "string" || !countryOf(country)) throw new UserError("Ese país no existe.");
  const list = citiesOf(country);
  if (typeof city !== "string" || !list.includes(city)) throw new UserError("Esa ciudad no existe.");
  return tx(async () => {
    const team = await teamOf(userId);
    if (!team || (await owners()).get(country) !== team) throw new UserError("Solo puedes comprar ciudades en países de tu equipo.");
    if (await db.prepare("SELECT 1 FROM vm_cities WHERE user_id = ? AND country = ? AND kind = ?").get(userId, country, city)) throw new UserError("Ya tienes esa ciudad.");
    const price = cityPrice(tierOf(country), list.indexOf(city));
    if (await balanceOf(userId) < price) throw new UserError(`Te faltan monedas: cuesta ${price}.`);
    await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'mundo_tienda', ?, ?)").run(userId, -price, `city:${country}:${city}`, `Ciudad: ${city}`);
    await db.prepare("INSERT INTO vm_cities (user_id, country, kind) VALUES (?, ?, ?)").run(userId, country, city);
    // Lo que da empieza a contar desde hoy
    await db.prepare("INSERT INTO vm_city_claim (user_id, day) VALUES (?, ?) ON CONFLICT DO NOTHING").run(userId, dayKey());
    return { price, name: city };
  });
}

/** Recoger las monedas de tus ciudades. */
export function claimCities(userId: string) {
  return tx(async () => {
    const p = await pending(userId, await teamOf(userId));
    if (!p.coins) throw new UserError("Ahora no hay nada que recoger. Vuelve mañana.");
    const today = dayKey();
    await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'mundo', ?, 'Tus ciudades') ON CONFLICT DO NOTHING").run(userId, p.coins, `ciudades:${today}`);
    await db.prepare("INSERT INTO vm_city_claim (user_id, day) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET day = excluded.day").run(userId, today);
    return { coins: p.coins };
  });
}
