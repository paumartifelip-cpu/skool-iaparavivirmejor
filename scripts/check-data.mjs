// Revisa que los datos del juego y de las cuentas cuadran (no modifica nada).
// Uso: npm run check:data   (con la web encendida o apagada)
import { DatabaseSync } from "node:sqlite";
import path from "node:path";

const db = new DatabaseSync(path.join(process.cwd(), "storage", "app.db"), { readOnly: true });
const q = (sql, ...a) => db.prepare(sql).all(...a);
let bad = 0;
function rule(name, rows, show = (r) => JSON.stringify(r)) {
  if (rows.length) {
    bad++;
    console.log(`✗ ${name} (${rows.length})`);
    rows.slice(0, 5).forEach((r) => console.log("    " + show(r)));
  } else console.log(`✓ ${name}`);
}

rule("Nadie tiene saldo negativo", q(`SELECT u.name, SUM(e.coins) AS saldo FROM coin_events e JOIN users u ON u.id = e.user_id GROUP BY e.user_id HAVING saldo < 0`));
rule("Ningún cromo tiene copias negativas o nivel imposible", q(`SELECT user_id, card_id, copies, level FROM user_cards WHERE copies < 0 OR level < 1 OR level > 10`));
rule("Ningún edificio pasa de nivel 3", q(`SELECT user_id, building, level FROM city WHERE level < 1 OR level > 3`));
rule("Ninguna pandilla pasa de 10 miembros", q(`SELECT gang_id, COUNT(*) n FROM gang_members GROUP BY gang_id HAVING n > 10`));
rule("Ninguna pandilla vacía o sin dueño válido", q(`SELECT g.id, g.name FROM gangs g WHERE NOT EXISTS (SELECT 1 FROM gang_members m WHERE m.gang_id = g.id) OR NOT EXISTS (SELECT 1 FROM gang_members m WHERE m.gang_id = g.id AND m.user_id = g.owner_id)`));
rule("Escalones de temporada entre 1 y 30", q(`SELECT user_id, season, tier FROM season_claims WHERE tier < 1 OR tier > 30`));
rule("Cada pique se devuelve como mucho una vez", q(`SELECT revenge_of, COUNT(*) n FROM pique_log WHERE revenge_of IS NOT NULL GROUP BY 1 HAVING n > 1`));
rule("Nadie se ha hecho un pique a sí mismo", q(`SELECT id FROM pique_log WHERE actor_id = target_id`));
rule("Sin movimientos de monedas desorbitados (±5000 de golpe)", q(`SELECT user_id, amount, kind FROM coin_ledger WHERE ABS(amount) > 5000`));
rule("Sin sesiones de cuentas borradas", q(`SELECT s.user_id FROM sessions s LEFT JOIN users u ON u.id = s.user_id WHERE u.id IS NULL`));
rule("Hay al menos un administrador", q(`SELECT 1 FROM users WHERE role = 'admin'`).length ? [] : [{ problema: "no hay admin" }]);
rule("Roles válidos", q(`SELECT id, role FROM users WHERE role NOT IN ('admin', 'member')`));
rule("Integridad de la base de datos", q(`PRAGMA integrity_check`).filter((r) => Object.values(r)[0] !== "ok"));
rule("Claves foráneas correctas", q(`PRAGMA foreign_key_check`));

console.log(bad ? `\n❌ ${bad} regla(s) no se cumplen` : "\n✅ Los datos cuadran");
process.exit(bad ? 1 : 0);
