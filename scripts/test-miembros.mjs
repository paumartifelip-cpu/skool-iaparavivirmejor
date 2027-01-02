// Prueba del buscador de miembros, con gente inventada. Sin base de datos ni web.
// Uso: npm run test:miembros
import { findPeople, peopleIndex } from "../src/lib/community/find-people.ts";

const P = ["Ángel Gutiérrez", "Íñigo Peña", "José Luis Muñoz", "María José Ibáñez", "Mariángel Vélez", "Guillermo Echeverría", "Yolanda Vázquez", "Helena Giménez", "Xavier Puig", "Núria Solé", "Francisco Hervás", "Begoña Llorente",
  "Ana García", "Anaïs Roca", "Wanda Kowalski", "Óscar", "CARMEN RUIZ", "Sergio de la Fuente", "Elena Quesada", "Zoe Ceballos", "Christian Bauer", "Juan Carlos Rey", "Pilar Valverde", "Hugo Jiménez", "Lucía Benítez"].map((name) => ({ name, location: null, bio: null, email: null }));
P[12].location = "Cádiz";
P[20].email = "chris.b@correo.test";
const ix = peopleIndex(P);
let ok = true;
const check = (c, m) => { console.log(`  ${c ? "✓" : "✗"} ${m}`); if (!c) ok = false; };
const first = (q, name) => { const r = findPeople(ix, q); const top = [...r.found, ...r.similar][0]?.name; check(top === name, `«${q}» → ${top ?? "nadie"}${top === name ? "" : ` (esperaba ${name})`}`); };

for (const [q, n] of [
  // sin tildes, mayúsculas, a medias, al revés, espacios de más
  ["angel", "Ángel Gutiérrez"], ["ANGEL", "Ángel Gutiérrez"], ["iñigo", "Íñigo Peña"], ["inigo", "Íñigo Peña"], ["pena", "Íñigo Peña"], ["munoz", "José Luis Muñoz"], ["gutie", "Ángel Gutiérrez"], ["  garcia   ana ", "Ana García"], ["oscar", "Óscar"], ["carmen", "CARMEN RUIZ"],
  // como suena
  ["elena jimenez", "Helena Giménez"], ["ibanes", "María José Ibáñez"], ["yorente", "Begoña Llorente"], ["basquez", "Yolanda Vázquez"], ["llolanda", "Yolanda Vázquez"], ["guiyermo", "Guillermo Echeverría"], ["echebarria", "Guillermo Echeverría"], ["erbas", "Francisco Hervás"], ["cebayos", "Zoe Ceballos"], ["kesada", "Elena Quesada"], ["soe", "Zoe Ceballos"],
  // letras mal, de más, de menos o cruzadas
  ["anegl", "Ángel Gutiérrez"], ["gutierez", "Ángel Gutiérrez"], ["begonia", "Begoña Llorente"], ["yolnada", "Yolanda Vázquez"], ["lusia benites", "Lucía Benítez"], ["valberde", "Pilar Valverde"], ["cristian", "Christian Bauer"], ["sergo", "Sergio de la Fuente"], ["guilermo echeveria", "Guillermo Echeverría"],
  // diminutivos, pegado, separado, con «de la»
  ["pepe", "José Luis Muñoz"], ["paco", "Francisco Hervás"], ["xavi", "Xavier Puig"], ["guille", "Guillermo Echeverría"], ["anagarcia", "Ana García"], ["mari angel", "Mariángel Vélez"], ["juancarlos", "Juan Carlos Rey"], ["sergio fuente", "Sergio de la Fuente"], ["sergio de la f", "Sergio de la Fuente"],
  // ciudad y email
  ["cadiz", "Ana García"], ["chris.b", "Christian Bauer"],
]) first(q, n);

check(findPeople(ix, "ana").found[0].name.startsWith("Ana"), "«ana»: primero los que se llaman Ana");
check(!findPeople(ix, "ana").found.some((m) => m.name === "Óscar"), "«ana» no saca a Óscar");
for (const q of ["xqzwk", "123456", "···"]) { const r = findPeople(ix, q); check(!r.found.length && !r.similar.length, `«${q}» → nadie`); }
check(findPeople(ix, "").found.length === 0, "vacío → nada");
const many = peopleIndex(Array.from({ length: 1000 }, (_, i) => ({ name: P[i % 25].name + " " + P[(i * 7) % 25].name })));
const t = performance.now();
for (let i = 0; i < 10; i++) findPeople(many, "guiyermo echebarria");
const ms = (performance.now() - t) / 10;
check(ms < 40, `1.000 miembros: ${ms.toFixed(1)} ms por búsqueda`);
console.log(ok ? "✅ El buscador de miembros funciona" : "❌ Algo falla");
process.exit(ok ? 0 : 1);
