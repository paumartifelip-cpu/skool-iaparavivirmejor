// Prueba del Calendario: la «Próxima clase» que pinta el servidor (con la zona horaria del alumno)
// debe decir el mismo día y la misma hora que luego pinta el navegador. Sin base de datos ni web.
// Uso: npm run test:calendario
import { nextClassPreview, validTimeZone } from "../src/lib/community/next-class.ts";
import { nextEvent } from "../src/lib/community/next-class.ts";

let ok = true;
const check = (c, m) => { console.log(`  ${c ? "✓" : "✗"} ${m}`); if (!c) ok = false; };
const ev = (o) => ({ id: "e", title: "Lunes de Skool", description: "", link: null, cover: null, duration_min: 60, recurrence: "weekly", ...o });

// Clase semanal creada en verano (lunes 19:00 en Madrid = 17:00 UTC): en invierno sigue a las 19:00 de Madrid.
const lunes = ev({ starts_at: "2026-06-01T17:00:00.000Z" });
const jueves = Date.parse("2026-12-17T15:00:00Z");
let p = nextClassPreview([lunes], "Europe/Madrid", jueves);
check(p?.day === "Lunes, 21 de diciembre" && p?.time === "19:00" && !p.live, `Madrid en invierno: ${p?.day} ${p?.time}`);
p = nextClassPreview([lunes], "America/Mexico_City", jueves);
check(p?.day === "Lunes, 21 de diciembre" && p?.time === "12:00", `México (19:00 de España): ${p?.day} ${p?.time}`);

// Durante la clase (y 15 minutos antes) sale «En directo».
p = nextClassPreview([lunes], "Europe/Madrid", Date.parse("2026-12-21T18:20:00Z"));
check(p?.live && p.time === "19:00", "en directo durante la clase");
p = nextClassPreview([lunes], "Europe/Madrid", Date.parse("2026-12-21T17:50:00Z"));
check(p?.live === true, "en directo 10 minutos antes");

// Una clase suelta ya pasada no sale; la más cercana gana.
const pasada = ev({ id: "p", title: "Vieja", recurrence: "none", starts_at: "2026-12-01T10:00:00Z" });
const pronto = ev({ id: "s", title: "Taller", recurrence: "none", starts_at: "2026-12-18T09:00:00Z" });
p = nextClassPreview([pasada, lunes, pronto], "Europe/Madrid", jueves);
check(p?.title === "Taller" && p.time === "10:00", `la más cercana: ${p?.title} ${p?.time}`);
check(nextClassPreview([pasada], "Europe/Madrid", jueves) === null, "sin clases futuras → nada");

// Una clase semanal es siempre a la misma hora de España; en cada país, la que toque.
for (const tz of ["Europe/Madrid", "America/Bogota", "Atlantic/Canary", "America/Argentina/Buenos_Aires"]) {
  const r = nextClassPreview([lunes], tz, Date.parse("2027-03-30T08:00:00Z"));
  // Lunes 5 de abril de 2027 a las 19:00 de España (17:00 UTC), en la hora de cada país
  const f = new Intl.DateTimeFormat("es-ES", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(Date.parse("2027-04-05T17:00:00Z"));
  check(r?.time === f, `${tz}: a las 19:00 de España (${f}) tras el cambio de hora`);
}

// Inicio y Comunidad: el aviso de la clase sigue ahí mientras dura (también en invierno).
for (const [now, want, m] of [
  ["2026-12-21T18:20:00Z", "2026-12-21T18:00:00.000Z", "Inicio: clase de invierno en curso"],
  ["2026-12-21T19:01:00Z", "2026-12-28T18:00:00.000Z", "Inicio: clase acabada → la siguiente"],
  ["2026-06-08T17:30:00Z", "2026-06-08T17:00:00.000Z", "Inicio: clase de verano en curso"],
  ["2027-03-22T17:30:00Z", "2027-03-22T18:00:00.000Z", "Inicio: último lunes de invierno"],
  ["2027-03-29T17:30:00Z", "2027-03-29T17:00:00.000Z", "Inicio: primer lunes de verano"],
]) {
  const r = nextEvent([lunes], Date.parse(now));
  check(r && new Date(r.start).toISOString() === want, `${m}: ${r && new Date(r.start).toISOString()}`);
}

// La cookie no se cree a ciegas.
check(validTimeZone("Europe/Madrid") === "Europe/Madrid", "zona válida");
check(validTimeZone("<script>") === null && validTimeZone(undefined) === null && validTimeZone("x".repeat(80)) === null, "zona rara → se ignora");

console.log(ok ? "✅ Calendario en orden" : "❌ Fallos en el calendario");
process.exit(ok ? 0 : 1);
