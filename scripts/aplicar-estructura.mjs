// Ordena cursos, módulos (bloques) y lecciones exactamente como dice docs/estructura-skool.md.
// OJO: trabaja sobre la base ANTIGUA (storage/app.db, SQLite). Úsalo antes de pasar los datos a Supabase
// (npm run db:migrate). Con la web ya en Postgres, los cambios de estructura se hacen desde el panel de admin.
// - Conserva las lecciones que ya existen (vídeo, texto, progreso, tests) cuando se sabe a cuál del documento corresponden.
// - Crea las que faltan (vacías) con su título exacto.
// - Lo que no encaja con seguridad va al curso borrador «Vídeos por colocar»; los cursos que no están en el documento pasan a borrador.
// Uso: node scripts/aplicar-estructura.mjs          (prueba, no escribe)
//      node scripts/aplicar-estructura.mjs --aplicar
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

const APPLY = process.argv.includes("--aplicar");
const db = new DatabaseSync("storage/app.db");
const id = () => randomBytes(8).toString("hex");
const norm = (s) => s.toLowerCase().normalize("NFC").replace(/\s+/g, " ").trim();

// ---------- 1. Leer el documento ----------
const md = readFileSync("docs/estructura-skool.md", "utf8").split("\n");
const doc = [];
let cur = null, block = null;
for (const line of md) {
  const h = line.match(/^## (\d+)\. (.+)$/);
  if (h) {
    cur = { n: +h[1], title: h[2].replace(/\s*\(Curso \d+\)\s*$/, "").trim(), desc: "", blocks: [] };
    doc.push(cur);
    block = null;
    continue;
  }
  if (!cur) continue;
  if (/^# /.test(line)) { cur = null; continue; }
  const d = line.match(/^- \*\*Descripción en Skool:\*\* (.+)$/);
  if (d) { cur.desc = d[1].trim() === "(sin descripción)" ? "" : d[1].trim(); continue; }
  const b = line.match(/^### .+? › (.+)$/);
  if (b) { block = { title: b[1].trim(), lessons: [] }; cur.blocks.push(block); continue; }
  const l = line.match(/^- (?!\*\*)(.+) — \*[^*]+\*\s*$/);
  if (l) {
    if (!block) { block = { title: cur.title, lessons: [] }; cur.blocks.push(block); }
    block.lessons.push(l[1].trim());
  }
}
if (doc.length !== 51) throw new Error(`El documento debería tener 51 cursos y tiene ${doc.length}`);

// ---------- 2. Qué lección existente va en qué lección del documento ----------
// [curso nº, bloque ('' = cualquiera), título en el documento, título actual en la web]
const MAP = [
  ...["La jaula que no ves", "No quieres dinero, quieres tiempo", "La vida que sueñas ya existe", "La llave acaba de aparecer"]
    .map((t, i) => [2, "Avanzado", `0${i + 1}. ${t}`, t]),
  ...["Que te recuerden", "Aparecer en el momento correcto", "Tu marca necesita un enemigo", "La claridad da confianza", "Planta tu bandera de marca"]
    .map((t, i) => [3, "Avanzado", `0${i + 1}. ${t}`, t]),
  ...["La palanca cambia todo", "Las cuatro palancas", "Crea algo que siga andando", "El puente", "El mismo resultado puede valer más",
    "El valor se muda de las manos a la cabeza", "Un sueldo depende de ti; la libertad no.", "Saca la estatua de la piedra",
    "El mapa de las tuberías", "Ahora solo queda construir"].map((t, i) => [4, "Avanzado", `${String(i + 1).padStart(2, "0")}. ${t}`, t]),
  // 04 - Laboratorio
  [5, "Quiero crear imágenes", "Crea imágenes con Nanobanana", "Google Nano Banana GRATIS (todos los modelos y trucos)"],
  [5, "Quiero crear imágenes", "Imágenes Avanzadas con Midjourney", "Curso Completo Midjourney Básico de 35 Minutos"],
  [5, "Quiero crear vídeos", "Google Whisk", "Google Wisk: mezcla a tu perro en París con estilo Pixar"],
  [5, "Quiero crear vídeos", "Crea vídeos con Sora", "Curso Express Sora en 9 minutos"],
  [5, "Quiero crear visuales", "Crea visuales con Napkin", "Curso Express Napkin en 6 minutos"],
  [5, "Quiero crear presentaciones", "Crea presentaciones con Gamma", "Curso Express Gamma en 13 Minutos"],
  [5, "Quiero crear publicaciones para redes", "Pomelli", "Google Pomelli: Tutorial Completo para Crear Contenido con IA"],
  [5, "Quiero crear canciones", "Canciones con Lyria", "Google Lyria 3.5: crea canciones con IA profesionales"],
  [5, "Quiero crear canciones", "Crear vídeo de Youtube con una canción", "De MP3 a YouTube: Convierte Canciones con IA en Vídeos en 5 Minutos"],
  [5, "Quiero crear agentes de IA", "Crea tu primer Gem", "Cómo Crear un Asistente de IA con Google Gemini Gems (GRATIS)"],
  [5, "Quiero hacer autom. simples", "Tu primera automatización con Google Opal", "Google Opal Tutorial: Cómo Crear Automatizaciones con IA Paso a Paso"],
  [5, "Quiero hacer autom. simples", "Automatización #2 con Google Opal: de PDF a AUDIO", "Cómo Convertir un PDF en Audio | Google Opal Paso a Paso"],
  [5, "Quiero hacer autom. simples", "Automatización #3 con Google Opal: SimCity", "Cómo Crear Juegos con IA usando Google Opal | Paso a Paso"],
  [5, "Quiero aprender a editar vídeo", "Google Vids: Crea videos para tu negocio con IA", "Google Vids Editor de vídeo: crea videos para tu negocio"],
  [5, "Quiero aprender a editar vídeo", "Bonus Masterclass: Final Cut Pro", "Curso Completo de Final Cut Pro [Gratis y en Español] (40 Minutos)"],
  [5, "Quiero hacer autom. complejas", "03 N8N tu mejor amigo", "Cómo crear un agente de IA con N8N para automatizar y ganar dinero [Paso a paso]"],
  [5, "Quiero crear páginas webs", "Vibe Coding", "¿Qué es el Vibe Coding? Explicado para principiantes"],
  [5, "Quiero usar IA en Google Workspace", "Gmail con IA", "Así uso Google Gemini en Gmail para ahorrar HORAS cada semana"],
  ...[
    ["01. Antigravity: Fundamentos, descarga e interfaz", "Instala y crea tu primera app con IA"],
    ["02. Antigravity: Colgar página web a internet", "Crea tu primera web y súbela a Internet"],
    ["03. Antigravity: Open Agent Manager", "El truco para usar varios agentes de IA a la vez"],
    ["04.Antigravity: Conectar a github", "Conectar a github"],
    ["05. Antigravity: Colgar tu web en Cloudfare", "Colgar tu web en Cloudfare"],
    ["06. Antigravity: Crear una app con IA integrada", "Añade IA en tu app (paso a paso con API de OpenAI)"],
    ["07. Antigravity: Ordenar archivos automáticamente", "Ordena tu ordenador en 1 clic con IA (sin saber programar)"],
    ["08. Antigravity: Renombra archivos automáticamente", "Cómo RENOMBRAR CIENTOS de archivos en segundos"],
    ["09. Antigravity: Eliminar archivos duplicados", "Elimina los archivos duplicados de tu ordenador"],
  ].map(([a, b]) => [5, "Quiero desarrollar Software con la IA", a, b]),
  ...[
    "Cómo usar Google Antigravity: crea tu primer CRM",
    "Google Antigravity Skills: así funcionan de verdad",
    "Cómo crear Skills automáticamente con Google Antigravity",
    "Cómo conectar NotebookLM con Google Antigravity usando MCP",
    "Cómo crear propuestas para clientes con Google Antigravity",
    "Cómo usar Agent Manager en Google Antigravity",
    "Cómo conectar GitHub con Google Antigravity paso a paso",
    "Cómo publicar una app de Google Antigravity con GitHub y Cloudflare",
    "Cómo crear una app tipo Twitter con Google Antigravity y Supabase",
    "Ordena tu ordenador y encuentra clientes",
    "Cómo encontrar clientes y enviar emails con Google Antigravity",
  ].map((t, i) => [5, "Live: Quiero desarrollar software con IA", `Día ${String(i + 1).padStart(2, "0")} — Google Antigravity (principiante total)`, t]),
  [5, "Antigravity 2.0", "Nueva temporada Google Antigravity 2.0 Día 01", "Google Antigravity 2.0: Todo lo NUEVO"],
  // HollyWood en Calzoncillos
  [8, "", "01. Crea el video de tu producto con IA.", "Cómo hacer el VÍDEO de tu producto con IA (sin grabar). Nuevo Higgsfield"],
  [8, "", "02. Crea tus anuncios con IA.", "Cómo crear anuncios con IA para tu negocio (paso a paso)"],
  [8, "", "03. Crea tu influencer con IA", "Cómo crear un influencer con IA en 3 pasos (sin cámara)"],
  [8, "", "08. Nuevo Chat GPT 6.2 Astra", "ChatGPT Astra 6.2 + Higgsfield: 5 cosas antes IMPOSIBLES"],
  [8, "", "10. El nuevo Seedance 2.5 ahora en 4K", "Seedance 2.5 en 4K: cómo crear anuncios con IA con tu cara (paso a paso)"],
  [8, "", "11. Crea tu telenovela con IA", "Cómo hacer tu TELENOVELA DRAMA con IA en 4 pasos (sin cámara)"],
  [8, "", "12. Crea con Fable 5.2", "Cómo hacer vídeos con Claude Fable 5.2: anuncios de tu producto paso a paso"],
  [8, "", "14. 40 ideas para ganar dinero con Higgsfield", "Cómo ganar dinero con Higgsfield: 40 ideas que casi nadie está usando"],
  [8, "", "15. Magi-2 el mejor modelo de vídeo calidad-precio", "Vídeos con I-A: 3 cosas que antes no podías hacer tan barato. MAGI-2"],
  // Mi abuela tiene Skills
  [9, "", "Google Gemini Skills 01", "Qué son las Habilidades de Google Gemini (Skills)"],
  [9, "", "Google Gemini Skills 02", "Google Gemini Habilidades (Skills): 50 nuevas que NO conoces"],
  // San Google al Día
  [11, "", "Google Gemini Hydrogen, Argon y Carbon", "Qué son Hydrogen, Argon y Carbon, los nuevos Gemini de Google"],
  [11, "", "Google Gemini 4 Argon Disponible", "Google Gemini 4 Argon: 7 cosas que antes no podías hacer"],
  [11, "", "Google Gemini 4 Argon", "Google Gemini 4 Argon: 5 novedades antes IMPOSIBLES"],
  [11, "", "Google Gemini 4. Prepárate.", "Cómo prepararte para Google Gemini 4"],
  [11, "", "Google Gemini 4. Filtraciones", "Google Gemini 4: TODO lo que se sabe y cuándo sale"],
  [11, "", "Google Gemini 3.8 Flash", "Google Gemini 3.8 Flash: ¿Cómo usarlo?"],
  [11, "", "Google Gemini 3.7 Flash", "Google Gemini 3.7 Flash: 5 cosas que antes no podías hacer"],
  // San Google Bendito
  [15, "", "Todo sobre Notebook LM", "Cómo usar NotebookLM paso a paso | Guía completa para principiantes"],
  [15, "", "Google Forms con IA", "Este es el nuevo Gemini Google Forms. Crea formularios en segundos."],
  [15, "", "Crea imágenes con NanoBanana", "Google Nano Banana GRATIS (todos los modelos y trucos)"],
  [15, "", "Google Pics", "Google Pics: 5 cosas que hace y ni Canva puede"],
  [15, "", "Google AI Studio", "Google AI Studio: TODAS las IAs de Google en un sitio (y GRATIS)"],
  [15, "", "Animaciones con Google Whisk", "Google Wisk: mezcla a tu perro en París con estilo Pixar"],
  [15, "", "Posts para redes con Pomelli", "Google Pomelli: Tutorial Completo para Crear Contenido con IA"],
  [15, "", "Gmail con IA", "Así uso Google Gemini en Gmail para ahorrar HORAS cada semana"],
  [15, "", "Youtube con IA", "Cómo usar la IA de Google en YouTube para hacer preguntas a cualquier vídeo"],
  // Que lo haga Spark.
  ...[
    "Qué es Gemini Spark, el nuevo agente de Google",
    "Gemini Spark no te aparece: los 6 motivos",
    "Cómo configurar Google Gemini Spark: los 2 ajustes clave",
    "Cómo usar Google Gemini Spark: le estás pidiendo mal las cosas",
    "Cómo hacer que Google Gemini Spark trabaje mientras duermes",
    "Cómo crear habilidades en Google Gemini Spark (y que las use)",
    "¿Es seguro Google Gemini Spark?",
    "Google Gemini Spark: Qué son los MCP y cómo conectar Canva paso a paso",
  ].map((t, i) => [18, "", null, t, i]),
  // Saber y cobrar
  ...[
    "La IA no te dará dinero si te falta esto",
    "Convierte lo que sabes en un servicio con IA",
    "Elige las 3 herramientas de IA para lanzar tu servicio",
    "Las 5 Automatizaciones que Todo Negocio Necesita",
    "Diseña tu mapa",
  ].map((t, i) => [19, "", null, t, i]),
  // Claude sin Fraude
  [21, "", "03. Crea con Fable 5.2", "Cómo hacer vídeos con Claude Fable 5.2: anuncios de tu producto paso a paso"],
  // Podcast
  [23, "", "01. Director de cine vs IA", "Un director de cine profesional revela sus herramientas de IA favoritas"],
  [23, "", "02. Agentes IA que parecen ficción", "Estos 3 Agentes IA parecen ciencia ficción"],
  [23, "", "03. La nueva forma de emprender", "La Nueva Forma de Emprender con IA (Y Ganar Dinero en 2025)"],
  [23, "", "04. De 0 a 4 MILLONES", "Cómo Bernat pasó de generar 40k € a 4 MILLONES con inteligencia artificial"],
  [23, "", "05. Gafas con Chat GPT", "Estas gafas son como tener ChatGPT en la cara"],
  [23, "", "07. Robots en CDMX", "Lo que descubrí en esta empresa de robots en CDMX"],
  [23, "", "08. Viajar sin Trabajo Online", "Viaja por el mundo SIN trabajo online (la historia real de Alan)"],
  [23, "", "09. Programadores vs IA", "Programadores VS Inteligencia Artificial - Entrevista con Pau Martí"],
  [23, "", "10. Crea apps en 24h", "Así están creando aplicaciones en 24 horas (Figma + Cursor)"],
  [23, "", "11. Reinventarse a los 62", "Empezó de cero a los 62… y ahora ayuda a otros a reinventarse"],
  [23, "", "12. Empleado vs Empresario", "Empleado vs Empresario: ¿Ser Pobre Es una Decisión?"],
  [23, "", "13. Convierte tu hobby en negocio", "Convierte tu Hobby en un Negocio Rentable con Funnels"],
  [23, "", "14. Crear una marca personal", "La dura verdad de crear una marca personal (nadie te prepara para esto)"],
  // El Gran Baúl › Podcast (copias)
  [16, "Podcast: Los amigos de Pau", "01. Manely, Director de cine profesional", "Un director de cine profesional revela sus herramientas de IA favoritas"],
  [16, "Podcast: Los amigos de Pau", "02. Bernat Casañas, TOP Expertos IA en España", "Cómo Bernat pasó de generar 40k € a 4 MILLONES con inteligencia artificial"],
  [16, "Podcast: Los amigos de Pau", "05. Adrián, Ingeniero con Gafas de IA", "Estas gafas son como tener ChatGPT en la cara"],
  [16, "Podcast: Los amigos de Pau", "06. Bienvenido, Ia vs Programadores", "Programadores VS Inteligencia Artificial - Entrevista con Pau Martí"],
  // Que Sude la Máquina
  [27, "", "01. N8N Tu Mejor Amigo", "Cómo crear un agente de IA con N8N para automatizar y ganar dinero [Paso a paso]"],
  [27, "", "08. Crea un agente en tu web", "Poner Agente de IA en página web gratis"],
];

// ---------- 3. Preparar ----------
const courses = db.prepare("select * from courses").all();
const byTitle = new Map(courses.map((c) => [norm(c.title), c]));
const lessons = db.prepare("select l.*, c.title ct from lessons l join courses c on c.id = l.course_id").all();
const lessonByTitle = new Map();
for (const l of lessons) if (!lessonByTitle.has(norm(l.title))) lessonByTitle.set(norm(l.title), l);

const docCourse = (n) => doc.find((c) => c.n === n);
const used = new Set(); // ids de lecciones existentes ya colocadas
const fill = new Map(); // "n|bloque|título" -> lección existente
const missing = [];
for (const [n, blk, title, old, idx] of MAP) {
  const c = docCourse(n);
  const src = lessonByTitle.get(norm(old));
  if (!src) { missing.push(`(no existe en la web) ${old}`); continue; }
  let target = null;
  for (const b of c.blocks) {
    if (blk && b.title !== blk) continue;
    const t = title ?? b.lessons[idx];
    if (b.lessons.includes(t)) { target = `${n}|${b.title}|${t}`; break; }
  }
  if (!target) { missing.push(`(no está en el documento) ${n} · ${blk} · ${title}`); continue; }
  fill.set(target, src);
}
if (missing.length) { console.log("❌ Correspondencias que fallan:\n  " + missing.join("\n  ")); process.exit(1); }

// ---------- 4. Aplicar ----------
const stats = { reused: 0, copied: 0, created: 0, modules: 0 };
db.exec("BEGIN");
try {
  const docIds = new Set();
  // Módulo temporal para no perder lecciones al borrar módulos viejos
  const parking = { course: id(), module: id() };
  db.prepare("insert into courses (id, title, description, position, published) values (?, 'Vídeos por colocar', 'Vídeos que ya estaban en la web y que el documento de Skool no sitúa con seguridad. Solo lo ve el admin: muévelos a su lección o bórralos.', 999, 0)").run(parking.course);
  db.prepare("insert into modules (id, course_id, title, position) values (?, ?, 'Por colocar', 0)").run(parking.module, parking.course);
  db.prepare("update lessons set course_id = ?, module_id = ?").run(parking.course, parking.module);

  for (const c of doc) {
    let row = byTitle.get(norm(c.title));
    if (!row) throw new Error(`Falta el curso «${c.title}» en la web`);
    docIds.add(row.id);
    db.prepare("update courses set position = ?, description = ? where id = ?").run(c.n - 1, c.desc, row.id);
    db.prepare("delete from modules where course_id = ?").run(row.id);
    c.blocks.forEach((b, bi) => {
      const mid = id();
      stats.modules++;
      db.prepare("insert into modules (id, course_id, title, position) values (?, ?, ?, ?)").run(mid, row.id, b.title, bi);
      b.lessons.forEach((t, li) => {
        const src = fill.get(`${c.n}|${b.title}|${t}`);
        if (src && !used.has(src.id)) {
          used.add(src.id);
          stats.reused++;
          db.prepare("update lessons set course_id = ?, module_id = ?, title = ?, position = ?, published = 1 where id = ?").run(row.id, mid, t, li, src.id);
        } else {
          stats[src ? "copied" : "created"]++;
          db.prepare("insert into lessons (id, course_id, module_id, title, position, video_url, content, published) values (?, ?, ?, ?, ?, ?, ?, 1)")
            .run(id(), row.id, mid, t, li, src?.video_url ?? null, src?.content ?? "");
        }
      });
    });
  }
  // Cursos que no están en el documento → borrador, al final; sus lecciones sin colocar se quedan en ellos
  const extras = courses.filter((c) => !docIds.has(c.id));
  extras.forEach((c, i) => {
    db.prepare("update courses set published = 0, position = ? where id = ?").run(100 + i, c.id);
    const mods = db.prepare("select id from modules where course_id = ? order by position").all(c.id);
    const mid = mods[0]?.id ?? (() => { const m = id(); db.prepare("insert into modules (id, course_id, title, position) values (?, ?, 'Módulo 1', 0)").run(m, c.id); return m; })();
    const own = lessons.filter((l) => l.course_id === c.id && !used.has(l.id));
    own.forEach((l, j) => { used.add(l.id); db.prepare("update lessons set course_id = ?, module_id = ?, position = ? where id = ?").run(c.id, mid, j, l.id); });
  });
  const left = db.prepare("select id, title, ct from (select l.id, l.title, '' ct from lessons l where l.course_id = ?)").all(parking.course);
  left.forEach((l, j) => db.prepare("update lessons set position = ?, published = 1 where id = ?").run(j, l.id));

  // Comprobación final: cada curso del documento tiene exactamente sus lecciones en orden
  for (const c of doc) {
    const row = byTitle.get(norm(c.title));
    const got = db.prepare("select m.title mt, l.title lt from lessons l join modules m on m.id = l.module_id where l.course_id = ? order by m.position, l.position").all(row.id).map((r) => `${r.mt}|${r.lt}`);
    const want = c.blocks.flatMap((b) => b.lessons.map((t) => `${b.title}|${t}`));
    if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`«${c.title}» no ha quedado igual que el documento`);
  }

  console.log(`Cursos del documento: ${doc.length} · módulos: ${stats.modules}`);
  console.log(`Lecciones: ${stats.reused} conservadas (con su vídeo y progreso) · ${stats.copied} copias con el mismo vídeo · ${stats.created} nuevas vacías`);
  console.log(`Cursos fuera del documento (pasan a borrador): ${extras.map((c) => c.title).join(", ") || "ninguno"}`);
  console.log(`«Vídeos por colocar» (borrador): ${left.length} lecciones`);
  for (const l of left) console.log("   · " + l.title);
  db.exec(APPLY ? "COMMIT" : "ROLLBACK");
  console.log(APPLY ? "\n✅ Aplicado" : "\n(prueba: no se ha guardado nada; añade --aplicar)");
} catch (e) {
  db.exec("ROLLBACK");
  throw e;
}
