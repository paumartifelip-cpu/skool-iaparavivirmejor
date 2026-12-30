// La web de cursos gratis (gratis.paumartifelip.com). Los textos viven en app_meta, «gratis_cursos», no en el repositorio.
//   node scripts/gratis.mjs                          → qué cursos hay y qué vídeos faltan
//   node scripts/gratis.mjs videos <slug> <archivo>  → pone los vídeos: un enlace de YouTube por línea, en orden (comprueba que se puedan ver)
//   node scripts/gratis.mjs curso <archivo.json>     → añade un curso, o cambia el que tenga el mismo slug
//   node scripts/gratis.mjs abrir | cerrar           → la enseña a todo el mundo, o solo a quien tenga la llave
import fs from "node:fs";
import { connect } from "./pg-tools.mjs";

const [cmd, a, b] = process.argv.slice(2);
const yt = (u) => u.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})(?![\w-])/)?.[1];
const stop = (m) => { throw new Error(m); };

async function check(url, n) {
  const id = yt(url) ?? stop(`Línea ${n}: no es un enlace de YouTube: ${url}`);
  const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://youtu.be/${id}`)}`);
  if (!r.ok) stop(`Clase ${n}: el vídeo ${id} no se puede ver (${r.status}). Tiene que estar en «oculto» o «público», no en «privado».`);
  return { id, title: (await r.json()).title };
}

const sql = connect();
try {
  await sql.begin(async (q) => {
    const [row] = await q`SELECT value FROM app_meta WHERE key = 'gratis_cursos' FOR UPDATE`;
    const data = row ? JSON.parse(row.value) : stop("Todavía no hay datos de la web gratuita.");
    if (cmd === "abrir" || cmd === "cerrar") data.open = cmd === "abrir";
    else if (cmd === "videos") {
      const c = data.courses.find((x) => x.slug === a) ?? stop(`No existe el curso «${a}».`);
      const links = fs.readFileSync(b, "utf8").split("\n").map((x) => x.trim()).filter(Boolean);
      if (links.length !== c.lessons.length) stop(`Hay ${links.length} enlaces y ${c.lessons.length} clases.`);
      const found = await Promise.all(links.map((l, i) => check(l, i + 1)));
      if (new Set(found.map((f) => f.id)).size !== found.length) stop("Hay un vídeo repetido.");
      found.forEach((f, i) => { c.lessons[i].video = f.id; console.log(`${i + 1}. ${c.lessons[i].title}  ←  ${f.title}`); });
    } else if (cmd === "curso") {
      const c = JSON.parse(fs.readFileSync(a, "utf8"));
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.slug ?? "") || ["gratis", "ver", "api"].includes(c.slug)) stop("El slug solo lleva minúsculas, números y guiones.");
      if (!c.title || !c.lead || !c.lessons?.length) stop("Faltan el título, la frase o las clases.");
      c.lessons.forEach((l, i) => (l.title && Array.isArray(l.intro) && Array.isArray(l.steps) && Array.isArray(l.files)) || stop(`La clase ${i + 1} está incompleta (title, intro, steps, files).`));
      const i = data.courses.findIndex((x) => x.slug === c.slug);
      if (i < 0) data.courses.push(c); else data.courses[i] = c;
    } else if (cmd) stop(`No conozco «${cmd}».`);
    if (cmd) await q`UPDATE app_meta SET value = ${JSON.stringify(data)} WHERE key = 'gratis_cursos'`;
    console.log(data.open ? "Web ABIERTA" : "Web CERRADA (solo con la llave)");
    for (const c of data.courses) console.log(`· ${c.title} (/${c.slug}): ${c.lessons.length} clases, ${c.lessons.filter((l) => /^[\w-]{11}$/.test(l.video ?? "")).length} con vídeo de YouTube`);
  });
} catch (e) {
  console.error(`No se ha cambiado nada. ${e.message}`);
  process.exitCode = 1;
} finally {
  await sql.end();
}
