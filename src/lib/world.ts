import "server-only";
import WORLD_DATA from "./world-data.json";
import { db } from "./db";
import {
  CONTINENT_MULT,
  CONTINENTS,
  conquestPrice,
  defenseFor,
  gangColor,
  maxCountries,
  REVENGE_HOURS,
  TRIBUTE,
  TRIBUTE_CAP_HOURS,
  type ContinentId,
  type Country,
} from "./world-rules";

export const WORLD = WORLD_DATA as Country[];
const BY_ID = new Map(WORLD.map((c) => [c.id, c]));
export const countryById = (id: string) => (typeof id === "string" ? BY_ID.get(id) : undefined);
const perContinent = WORLD.reduce((m, c) => m.set(c.c, (m.get(c.c) ?? 0) + 1), new Map<ContinentId, number>());

const iso = (sql: string) => Date.parse(sql.replace(" ", "T") + (sql.endsWith("Z") ? "" : "Z"));
const sqlNow = () => new Date().toISOString().slice(0, 19).replace("T", " ");

export function treasuryOf(gangId: string): number {
  return (db.prepare("SELECT COALESCE(SUM(amount), 0) AS n FROM gang_ledger WHERE gang_id = ?").get(gangId) as { n: number }).n;
}

type OwnerRow = { country: string; gang_id: string; paid: number; capital: number; since: string; tribute_at: string };
export function owners(): Map<string, OwnerRow> {
  return new Map((db.prepare("SELECT * FROM world_owners").all() as OwnerRow[]).map((r) => [r.country, r]));
}

/** Lecciones de los miembros de cada pandilla en los últimos 7 días (su defensa). */
export function gangLessons7d(): Map<string, number> {
  const rows = db
    .prepare(
      `SELECT m.gang_id, COUNT(p.lesson_id) AS n FROM gang_members m
       LEFT JOIN lesson_progress p ON p.user_id = m.user_id AND p.completed_at >= datetime('now', '-7 days')
       GROUP BY m.gang_id`,
    )
    .all() as { gang_id: string; n: number }[];
  return new Map(rows.map((r) => [r.gang_id, r.n]));
}

/** Continentes enteros de cada pandilla. */
function fullContinents(own: Map<string, OwnerRow>): Map<string, Set<ContinentId>> {
  const count = new Map<string, Map<ContinentId, number>>();
  for (const [cid, o] of own) {
    const c = BY_ID.get(cid);
    if (!c) continue;
    const m = count.get(o.gang_id) ?? new Map<ContinentId, number>();
    m.set(c.c, (m.get(c.c) ?? 0) + 1);
    count.set(o.gang_id, m);
  }
  const out = new Map<string, Set<ContinentId>>();
  for (const [g, m] of count) out.set(g, new Set([...m].filter(([c, n]) => n >= (perContinent.get(c) ?? Infinity)).map(([c]) => c)));
  return out;
}

/** Tributo que da cada país al día (doble si la pandilla tiene el continente entero). */
function tributeOf(country: Country, full: Set<ContinentId> | undefined) {
  return TRIBUTE[country.t] * (full?.has(country.c) ? CONTINENT_MULT : 1);
}

/** Cobra el tributo acumulado de los países de una pandilla (como mucho 3 días). Devuelve lo cobrado. */
export function collectTribute(gangId: string): number {
  const own = owners();
  const full = fullContinents(own).get(gangId);
  const now = Date.now();
  let total = 0;
  const upd = db.prepare("UPDATE world_owners SET tribute_at = ? WHERE country = ? AND tribute_at = ?");
  for (const o of own.values()) {
    if (o.gang_id !== gangId) continue;
    const c = BY_ID.get(o.country);
    if (!c) continue;
    // Lo que pasa de 3 días no se acumula: se cuenta desde hace como mucho 3 días
    const start = Math.max(iso(o.tribute_at), now - TRIBUTE_CAP_HOURS * 36e5);
    const perDay = tributeOf(c, full);
    const coins = Math.floor((perDay * (now - start)) / 864e5);
    if (coins < 1) continue;
    // El reloj avanza solo lo cobrado (lo que sobra al redondear se queda para la próxima vez)
    const next = new Date(start + (coins / perDay) * 864e5).toISOString().slice(0, 19).replace("T", " ");
    if (upd.run(next, o.country, o.tribute_at).changes) total += coins;
  }
  if (total > 0)
    db.prepare("INSERT INTO gang_ledger (gang_id, amount, kind, ref, note) VALUES (?, ?, 'tributo', ?, 'Tributo de vuestros países')").run(gangId, total, `${now}`);
  return total;
}

export type MapCountry = {
  id: string;
  owner: string | null; // id de la pandilla
  capital: boolean;
  price: number; // lo que te costaría a ti ahora
  defense: number; // % de defensa del dueño
  protected: boolean; // capital protegida
  revenge: boolean; // te la quitaron hace poco: precio rebajado
  tribute: number; // monedas al día
};
export type MapGang = { id: string; name: string; emoji: string; color: string; countries: number; tribute: number; members: number; continents: ContinentId[] };

/** Todo lo que necesita la pantalla del mapa, visto por una pandilla (o por quien no tiene). */
export function worldView(myGang: string | null) {
  const own = owners();
  const lessons = gangLessons7d();
  const full = fullContinents(own);
  const gangs = db.prepare("SELECT g.id, g.name, g.emoji, (SELECT COUNT(*) FROM gang_members m WHERE m.gang_id = g.id) AS members FROM gangs g").all() as {
    id: string;
    name: string;
    emoji: string;
    members: number;
  }[];
  const lost = myGang
    ? new Set(
        (
          db
            .prepare(`SELECT country FROM world_log WHERE from_gang = ? AND at >= datetime('now', ?)`)
            .all(myGang, `-${REVENGE_HOURS} hours`) as { country: string }[]
        ).map((r) => r.country),
      )
    : new Set<string>();

  const countries: MapCountry[] = WORLD.map((c) => {
    const o = own.get(c.id);
    const def = o ? defenseFor(lessons.get(o.gang_id) ?? 0) : 0;
    const revenge = !!o && o.gang_id !== myGang && lost.has(c.id);
    return {
      id: c.id,
      owner: o?.gang_id ?? null,
      capital: !!o?.capital,
      price: conquestPrice(c.t, def, revenge),
      defense: Math.round(def * 100),
      protected: !!o?.capital && (lessons.get(o.gang_id) ?? 0) > 0,
      revenge,
      tribute: tributeOf(c, o ? full.get(o.gang_id) : undefined),
    };
  });

  const mapGangs: MapGang[] = gangs
    .map((g) => {
      const mine = countries.filter((c) => c.owner === g.id);
      return {
        id: g.id,
        name: g.name,
        emoji: g.emoji,
        color: gangColor(g.id),
        members: g.members,
        countries: mine.length,
        tribute: mine.reduce((n, c) => n + c.tribute, 0),
        continents: [...(full.get(g.id) ?? [])],
      };
    })
    .filter((g) => g.members > 0)
    .sort((a, b) => b.countries - a.countries || b.tribute - a.tribute);

  // Quién manda en cada continente (la pandilla con más países allí)
  const rulers = (Object.keys(CONTINENTS) as ContinentId[]).map((cont) => {
    const tally = new Map<string, number>();
    for (const c of WORLD) if (c.c === cont && own.get(c.id)) tally.set(own.get(c.id)!.gang_id, (tally.get(own.get(c.id)!.gang_id) ?? 0) + 1);
    const best = [...tally].sort((a, b) => b[1] - a[1])[0];
    return { id: cont, total: perContinent.get(cont) ?? 0, gang: best ? best[0] : null, count: best ? best[1] : 0 };
  });

  return { countries, gangs: mapGangs, rulers };
}

export function myEmpire(gangId: string) {
  const members = (db.prepare("SELECT COUNT(*) AS n FROM gang_members WHERE gang_id = ?").get(gangId) as { n: number }).n;
  const count = (db.prepare("SELECT COUNT(*) AS n FROM world_owners WHERE gang_id = ?").get(gangId) as { n: number }).n;
  const lessons = gangLessons7d().get(gangId) ?? 0;
  const moves = db
    .prepare(
      `SELECT l.kind, l.amount, l.note, l.created_at, u.name AS user_name FROM gang_ledger l LEFT JOIN users u ON u.id = l.user_id
       WHERE l.gang_id = ? ORDER BY l.created_at DESC, l.id DESC LIMIT 8`,
    )
    .all(gangId) as { kind: string; amount: number; note: string; created_at: string; user_name: string | null }[];
  return { treasury: treasuryOf(gangId), members, count, max: maxCountries(members), defense: Math.round(defenseFor(lessons) * 100), lessons, moves };
}

/** Lo último que ha pasado en el mapa (conquistas). */
export function worldNews(limit = 8) {
  return db
    .prepare(
      `SELECT w.country, w.price, w.at, g.name AS gang, g.emoji, f.name AS from_name, f.emoji AS from_emoji, u.name AS user_name
       FROM world_log w LEFT JOIN gangs g ON g.id = w.gang_id LEFT JOIN gangs f ON f.id = w.from_gang LEFT JOIN users u ON u.id = w.user_id
       ORDER BY w.at DESC, w.id DESC LIMIT ?`,
    )
    .all(limit) as { country: string; price: number; at: string; gang: string | null; emoji: string | null; from_name: string | null; from_emoji: string | null; user_name: string | null }[];
}

export { sqlNow };
