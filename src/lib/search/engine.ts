/**
 * El motor del buscador. Funciona igual en el navegador (sugerencias al instante, sin esperar a la red)
 * y en el servidor (página de resultados).
 *
 * Perdona cómo escribe la gente: sin tildes, en mayúsculas, con faltas (b/v, h, ll/y, c/z/s), con letras cambiadas,
 * a medio escribir, con palabras pegadas o separadas («chat gpt» = «chatgpt») y con sinónimos («plata» = «dinero»).
 */

export type Kind = "pagina" | "curso" | "leccion" | "post" | "miembro";
/** Una cosa que se puede encontrar. */
export type Item = {
  k: Kind;
  id: string;
  /** Lo que se lee. */
  t: string;
  /** Dirección a la que lleva. */
  h: string;
  /** Segunda línea: el curso de la lección, quién publica… */
  s?: string;
  /** Otro título de lo mismo (el formal del Master, o el original si se está en Master). */
  a?: string;
  /** De qué va: descripción y palabras sueltas. */
  x?: string;
  /** Imagen (portada o foto). */
  i?: string | null;
};
/** `w`: palabras del título que coinciden, para marcarlas. `full`: ha encontrado todo lo importante que se buscaba. */
export type Hit = { item: Item; score: number; w: string[]; full: boolean };

/** Minúsculas, sin tildes, sin emojis ni signos. «¡Automatización!» → «automatizacion». */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\bi a\b/g, "ia")
    .replace(/\b([a-z]) (\d) ([a-z])\b/g, "$1$2$3") // «n 8 n»
    .trim();
}
const words = (s: string) => {
  const n = norm(s);
  return n ? n.split(" ").map((w) => (/^0+\d/.test(w) ? w.replace(/^0+/, "") : w)) : [];
};

// Palabras que no dicen qué se busca.
const STOP = new Set(
  ("a al ante con de del desde donde e el ella en entre es esta este esto estos estas eso ese esa la las le les lo los me mi mis muy ni no o os para pero por que quien se ser si sin " +
    "sobre son su sus te ti tu tus u un una uno unos unas y ya yo hay he ha cual cuando como cuanto q k x d i the of to cosas algo alguna alguno tengo tiene estoy soy va vas voy puede nos " +
    "favor otro otra otros otras nada todo todos todas toda tan asi aqui ahi ser debo hasta asta sea sino mas bien solo cada le hago favor hola quisiera gustaria amb els per una meu meva").split(" "),
);
// Palabras de relleno en una pregunta: cuentan, pero poco.
const SOFT = new Set(
  ("hacer hago hace haz hacerlo crear creo crea puedo poder quiero saber aprender aprendo necesito usar uso utilizar funciona ver buscar busco encontrar poner pongo sacar clase clases curso cursos leccion lecciones " +
    "video tutorial tema nuevo nueva mejor mas gratis facil forma manera explicacion explicame tener dar fer vull ensename paso pasos").split(" "),
);

/** Grupos de palabras que para un alumno son lo mismo (ya sin tildes). Dentro de un grupo, cualquiera encuentra a las demás. */
const SYNONYMS = [
  "dinero plata pasta lana guita ingresos ganar monetizar monetiza monetizacion ganancias rico riqueza diners",
  "cobrar cobro precio precios tarifa tarifas caro cobras",
  "impuestos hacienda tributos fiscal fiscales fiscalidad irpf iva sat renta declaracion gestor asesor",
  "video videos pelicula peliculas clip clips cine grabar filmar",
  "editar edicion editor montar montaje",
  "foto fotos imagen imagenes fotografia fotografias retrato dibujo dibujos ilustracion",
  "cancion canciones musica cantar suno lyria",
  "web webs pagina sitio website landing dominio",
  "app apps aplicacion aplicaciones programa software",
  "whatsapp whatsap wasap wassap guasap guasa wats whats wsp",
  "youtube yutub yutube iutub youtuber",
  "instagram insta ig instagran reels reel",
  "tiktok tictoc tiktoks",
  "facebook meta feisbuk feis face fb",
  "redes sociales instagram tiktok posts publicaciones contenido",
  "chatgpt gpt chatgtp chagpt chatyipiti openai",
  "gemini geminis yemini jemini",
  "claude clod claud cloud claudio clode",
  "higgsfield jigsfild higsfield higgfield",
  "heygen eigen jeigen heigen",
  "n8n nochoene ene8ene",
  "avatar avatares clon gemelo",
  "cliente clientes compradores clientela prospectos leads",
  "vender venta ventas vendedor comercial vendo",
  "anuncio anuncios publicidad propaganda ads",
  "negocio negocios empresa emprender emprendimiento emprendedor emprendedores autonomo",
  "receta recetas cocina cocinar comida comer dieta",
  "dieta comida comer alimentacion nutricion adelgazar salud saludable sano plato",
  "viajar viaje viajes viajero viajando nomada",
  "japon japones japonesa nipon",
  "habito habitos rutina disciplina",
  "concentracion concentrarme concentrarse foco enfoque distraccion distracciones atencion productividad procrastinar",
  "invertir inversion inversiones bolsa acciones fondos ahorro ahorrar ahorros",
  "deuda deudas prestamo credito hipoteca",
  "tarjeta visa credito",
  "arquitectura arquitecto arquitectos planos casas construir",
  "cuento cuentos fabula fabulas historia historias relato relatos",
  "directo directos vivo zoom live",
  "grabacion grabaciones grabados",
  "automatizar automatizacion automatizaciones automatico automatica bot",
  "agente agentes asistente asistentes empleados bot bots",
  "prompt prompts instrucciones pront promt",
  "skill skills habilidades esquil",
  "presentacion presentaciones diapositivas slides powerpoint",
  "documento documentos pdf word",
  "voz audio microfono dictar hablar",
  "movil celular telefono",
  "ordenador computadora compu computador pc portatil",
  "traducir traduccion traductor idioma idiomas",
  "empezar inicio comenzar principio principiante bienvenida bienvenidos",
  "llc eeuu usa estados unidos americana",
  "nino ninos nietos hijos chicos peques nenes crios",
  "correo email mail gmail",
  "conversacion conversaciones chat chats",
  "cartel carteles pancarta flyer folleto poster imagen imagenes",
  "equivoca equivocar equivocarse inventa inventar mentira mentiras miente alucinacion alucinaciones error errores",
  "presupuesto presupuestos propuesta propuestas",
  "gracias agradecer agradecimiento gratitud",
  "autocad plano planos arquitectura arquitecto",
  "historia historias storytelling",
  "solas solo programada programadas tareas automatico",
  "vale cuesta costar precio precios planes",
  "referidos recomendar invitar amigos afiliados",
  "repetidos repetidas duplicados duplicadas duplicado",
  "subtitulos subtitulo capcut texto",
  "estafa estafas timo fraude engano seguridad cuidado",
  "novela serie telenovela",
  "pensar pensarlo duda dudas objecion objeciones",
  "jubilado jubilados mayores mayor edad reinventarse",
  "contestador contestadora contesta contestar recepcionista secretaria llamada llamadas telefono",
  "descargar descarga instalar instala bajar",
  "verguenza timidez timido cara camara",
  "distraer distraigo distraido despistado concentrarse foco ardilla",
  "factura facturas gasto gastos",
  "gafas lentes anteojos",
  "dolares dolar divisas eeuu llc",
  "trabajo empleo empleado curro laburo chamba pega jefe oficina sueldo",
  "skool skul escul",
  "privacidad seguridad secretos privado datos",
  "pesado pesada cansino molestar insistir",
  "hoja excel sheets calculo",
  "logo logotipo diseno disenar identidad iconista",
  "embudo funnel",
  "miembros alumnos companeros gente",
  "album cromos cartas personajes coleccion",
  "calendario agenda fecha fechas horario eventos",
  "suscripcion pago pagos cuota baja cancelar factura mensualidad",
  "contrasena clave password perfil cuenta",
].map((g) => g.split(" "));
const SYN = new Map<string, Set<string>>();
for (const g of SYNONYMS) for (const w of g) for (const o of g) if (o !== w) (SYN.get(w) ?? SYN.set(w, new Set()).get(w)!).add(o);

/** La raíz de una palabra: quita plurales y la vocal final. «videos», «vídeo» → «vide». */
function stem(w: string): string {
  if (w.length < 4 || /\d/.test(w)) return w;
  let s = w;
  if (s.endsWith("ces")) s = s.slice(0, -3) + "z";
  else if (s.endsWith("es") && s.length > 5) s = s.slice(0, -2);
  else if (s.endsWith("s")) s = s.slice(0, -1);
  return s.length > 3 ? s.replace(/[aeo]$/, "") : s;
}

/** Cómo suena en español: une b/v, quita la h, ll=y, z/ce/ci=s, qu/k=c, ge/gi=j, w=gu, y letras repetidas. */
export function sound(w: string): string {
  return w
    .replace(/ch/g, "1")
    .replace(/sh/g, "1")
    .replace(/ph/g, "f")
    .replace(/^wh?/, "gu")
    .replace(/h/g, "")
    .replace(/ll/g, "y")
    .replace(/v/g, "b")
    .replace(/qu(?=[ei])/g, "k")
    .replace(/c(?=[ei])/g, "s")
    .replace(/[cq]/g, "k")
    .replace(/z/g, "s")
    .replace(/x/g, "s")
    .replace(/gu(?=[ei])/g, "g")
    .replace(/(?<!^)g(?=[ei])/g, "j")
    .replace(/mp|mb|nb|np/g, (m) => "n" + (m[1] === "p" ? "p" : "b"))
    .replace(/y$/, "i")
    .replace(/(.)\1+/g, "$1");
}

/** Letras que hay que cambiar, poner, quitar o cruzar para pasar de una palabra a otra (se para al pasar de `max`). */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      row.push(v);
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = row;
  }
  return prev[b.length];
}
const typos = (len: number) => (len <= 2 ? 0 : len <= 5 ? 1 : len <= 9 ? 2 : 3);

/** La raíz de un verbo o de su familia: «subir», «sube», «subiendo» → «sub». Vacía si se queda en nada. */
function root(w: string): string {
  if (/\d/.test(w)) return "";
  const r = w.replace(/(ando|iendo|ados?|idos?|adas?|idas?|aciones|acion|ar|er|ir|an|en|as|es|os|o|a|e|s)$/, "");
  return r.length >= 3 ? r : "";
}

type Word = { w: string; stem: string; sound: string; root: string; base: string };
const word = (w: string): Word => ({ w, stem: stem(w), sound: sound(w), root: root(w), base: sound(stem(w)) });

/** Parecido sin errores de por medio: igual, plural, empieza igual, suena igual. */
function sure(q: Word, d: Word, typing: boolean): number {
  if (q.w === d.w) return 1;
  if (/^\d+$/.test(q.w)) return 0; // los números, exactos
  if (q.stem === d.stem) return 0.97;
  const n = q.w.length;
  if (d.w.startsWith(q.w) && (n >= 3 || (typing && n >= 2))) return (typing ? 0.94 : 0.86) - 0.12 * (1 - n / d.w.length);
  if (n >= 3 && q.sound === d.sound) return 0.93;
  if (n >= 4 && q.base.length >= 3 && q.base === d.base) return 0.91; // «birales» → «viral»
  if (n >= 5 && q.stem.length >= 4 && d.stem.startsWith(q.stem)) return 0.8;
  if (n >= 4 && q.sound.length >= 4 && d.sound.startsWith(q.sound)) return typing ? 0.84 : 0.76;
  if (n >= 5 && d.w.endsWith(q.w)) return 0.8; // «novela» → «telenovela»
  if (d.w.length >= 5 && d.stem.length >= 4 && d.stem.length >= q.stem.length * 0.6 && q.stem.startsWith(d.stem)) return 0.76;
  if (q.root && q.root === d.root) return q.root.length >= 4 ? 0.8 : 0.7;
  return 0;
}
/** Parecido con errores al teclear. */
function unsure(q: Word, d: Word, typing: boolean): number {
  const n = q.w.length;
  if (n < 3 || d.w.length < 3 || STOP.has(d.w)) return 0;
  // Nombres con números («n8m» → «n8n»)
  if (/\d/.test(q.w + d.w)) return /\d/.test(q.w) && /[a-z]/.test(q.w) && /[a-z]\d/.test(d.w) && q.w[0] === d.w[0] && distance(q.w, d.w, 1) <= 1 ? 0.7 : 0;
  let best = 0;
  const max = typos(n);
  const e = Math.min(distance(q.w, d.w, max), distance(q.sound, d.sound, max) + 0.25);
  if (e <= max && e < Math.max(n, d.w.length) * 0.42) {
    // En palabras cortas solo vale si empieza igual: «gato» no es «dato»
    if (n > 5 || q.sound[0] === d.sound[0] || q.w[0] === d.w[0]) best = 0.88 - (0.9 * e) / Math.max(n, 5) - (q.w[0] === d.w[0] || q.sound[0] === d.sound[0] ? 0 : 0.1);
  }
  // A medio escribir y además con un error: «automatiss» → «automatización»
  if (n >= 4 && d.w.length > n) {
    const m = n >= 8 ? 2 : 1;
    const s = q.sound;
    const p = Math.min(distance(q.w, d.w.slice(0, n), m), distance(s, d.sound.slice(0, s.length), m) + 0.25);
    if (p <= m && q.w[0] === d.w[0]) best = Math.max(best, (typing ? 0.74 : 0.62) - 0.1 * (p - 1));
  }
  // Misma familia: «automatizar» y «automatización», «vendedor» y «vender»
  let c = 0;
  while (c < n && c < d.w.length && q.w[c] === d.w[c]) c++;
  if (c >= 5 && c / Math.max(n, d.w.length) >= 0.55) best = Math.max(best, 0.72);
  return best;
}

type Field = { id: number; weight: number; title: boolean };
export type Index = { items: Item[]; vocab: Word[]; docs: Field[][]; titles: string[]; counts: number[]; find: Map<string, number> };

const W_TITLE = 1;
const W_ALT = 0.74;
const W_SUB = 0.5;
const W_TEXT = 0.6;

export function buildIndex(items: Item[]): Index {
  const vocab: Word[] = [];
  const find = new Map<string, number>();
  const idOf = (w: string) => {
    let id = find.get(w);
    if (id === undefined) {
      id = vocab.length;
      find.set(w, id);
      vocab.push(word(w));
    }
    return id;
  };
  const counts: number[] = [];
  const docs = items.map((it) => {
    const best = new Map<number, Field>();
    const add = (text: string | undefined, weight: number, title = false) => {
      if (!text) return;
      const ws = words(text);
      ws.forEach((w, i) => {
        if (!title && STOP.has(w)) return;
        const put = (v: string, wt: number) => {
          const id = idOf(v);
          const was = best.get(id);
          if (!was || was.weight < wt) best.set(id, { id, weight: wt, title });
        };
        put(w, weight);
        // Dos palabras seguidas, también pegadas: «Chat GPT» se encuentra con «chatgpt»
        const next = ws[i + 1];
        if (title && next && w.length + next.length <= 14 && !STOP.has(w) && !STOP.has(next)) put(w + next, weight * 0.98);
      });
    };
    add(it.t, W_TITLE, true);
    add(it.a, W_ALT);
    add(it.s, it.k === "leccion" ? W_SUB : 0.4);
    add(it.x, W_TEXT);
    counts.push(words(it.t).filter((w) => !STOP.has(w) && !/^\d+$/.test(w)).length || 1);
    return [...best.values()];
  });
  return { items, vocab, docs, titles: items.map((i) => words(i.t).join(" ")), counts, find };
}

/** «letrasdetrasdelvideo» → «letras detras del video», si cada trozo existe en la escuela. */
function unglue(index: Index, w: string): string[] {
  if (w.length < 9 || /\d/.test(w) || index.find.has(w)) return [w];
  const ok = (p: string) => (p.length >= 3 && index.find.has(p)) || STOP.has(p);
  const best: (string[] | null)[] = [[]];
  for (let e = 1; e <= w.length; e++) {
    best[e] = null;
    for (let b = Math.max(0, e - 16); b < e; b++) {
      const before = best[b];
      const piece = w.slice(b, e);
      if (before && ok(piece) && (!best[e] || before.length + 1 < best[e]!.length)) best[e] = [...before, piece];
    }
  }
  const parts = best[w.length];
  return parts && parts.length > 1 && parts.length <= Math.ceil(w.length / 4) && parts.some((p) => p.length >= 4) ? parts.filter((p) => !STOP.has(p)) : [w];
}

/** Las palabras de la búsqueda que dicen algo (si todas son de relleno, todas). */
function queryWords(q: string): string[] {
  const all = words(q).slice(0, 14);
  const some = all.filter((w, i) => !STOP.has(w) || (i === all.length - 1 && all.length === 1));
  return some.length ? some : all;
}

/** Cuánto se parece cada palabra de la escuela a la palabra buscada. */
function similar(index: Index, w: string, typing: boolean): Map<number, number> {
  const q = word(w);
  const out = new Map<number, number>();
  let top = 0;
  index.vocab.forEach((d, i) => {
    const s = sure(q, d, typing);
    if (s) out.set(i, s);
    if (s > top) top = s;
  });
  // Sinónimos (también si la palabra está escrita como suena)
  const keys = [...SYN];
  const syn =
    SYN.get(w) ??
    keys.find(([k]) => k.length > 3 && (stem(k) === q.stem || sound(k) === q.sound))?.[1] ??
    // …o con un error al teclear («presupestos»), si no se parece a nada más
    (top < 0.8 && w.length >= 5 ? keys.find(([k]) => k.length > 4 && k[0] === w[0] && distance(k, w, 1) <= 1)?.[1] : undefined) ??
    (top < 0.8 && typing && w.length >= 4 ? keys.find(([k]) => k.startsWith(w))?.[1] : undefined);
  // Solo se supone un error al teclear si la palabra, tal cual, no existe en la escuela
  if (top < 0.9 && !(syn && SYN.has(w)))
    index.vocab.forEach((d, i) => {
      const s = unsure(q, d, typing) * (top > 0.8 ? 0.8 : 1);
      if (s > (out.get(i) ?? 0)) out.set(i, s);
    });
  if (syn) {
    // Si la palabra existe tal cual en la escuela, lo suyo va delante de sus sinónimos
    const v = top >= 0.97 ? 0.72 : 0.82;
    index.vocab.forEach((d, i) => {
      if ((syn.has(d.w) || syn.has(d.w.replace(/e?s$/, ""))) && (out.get(i) ?? 0) < v) out.set(i, v);
    });
  }
  return out;
}

const KIND_BONUS: Record<Kind, number> = { pagina: 0.1, curso: 0.1, leccion: 0.02, post: 0, miembro: 0.03 };

export function rank(index: Index, query: string, limit = 30): Hit[] {
  const qs = queryWords(query).flatMap((w) => unglue(index, w));
  if (!qs.length) return [];
  const typed = !/\s$/.test(query);
  const sims = qs.map((w, i) => similar(index, w, typed && i === qs.length - 1));
  // Palabras separadas de más: «note book» → «notebook»
  for (let i = 0; i + 1 < qs.length; i++) {
    const joined = qs[i] + qs[i + 1];
    if (joined.length < 5 || joined.length > 16) continue;
    const jw = word(joined);
    index.vocab.forEach((d, id) => {
      const s = sure(jw, d, typed && i + 2 === qs.length);
      if (s >= 0.84)
        for (const m of [sims[i], sims[i + 1]]) if ((m.get(id) ?? 0) < s) m.set(id, s);
    });
  }
  const N = index.items.length;
  const found = qs.map(() => new Float32Array(N));
  const inTitle = qs.map(() => new Uint8Array(N));
  const wordsHit: number[][] = Array.from({ length: N }, () => []);
  index.docs.forEach((fields, d) => {
    for (const f of fields)
      for (let i = 0; i < qs.length; i++) {
        const s = sims[i].get(f.id);
        if (!s) continue;
        if (s * f.weight > found[i][d]) {
          found[i][d] = s * f.weight;
          inTitle[i][d] = f.title ? 1 : 0;
        }
        if (f.title && s >= 0.5) wordsHit[d].push(f.id);
      }
  });
  // Cuanto más rara es una palabra, más importa («ia» sale en todas partes; «telegram», en una)
  const weights = qs.map((w, i) => {
    let n = 0;
    for (let d = 0; d < N; d++) if (found[i][d] >= 0.45) n++;
    const rare = n ? Math.max(0.12, Math.log(1 + N / n) / Math.log(1 + N)) : 0.35;
    // Una palabra que solo se parece a algo (quizá mal entendida) manda menos que una segura
    let sure = 0.5;
    for (const v of sims[i].values()) if (v > sure) sure = v;
    return rare ** 0.7 * (n ? sure * sure : 1) * (SOFT.has(w) ? 0.3 : 1) * (/^\d$/.test(w) ? 0.6 : 1);
  });
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const phrase = words(query).join(" ");
  const all: (Hit & { cover: number })[] = [];
  for (let d = 0; d < N; d++) {
    let sum = 0;
    let got = 0;
    let titleSum = 0;
    for (let i = 0; i < qs.length; i++) {
      if (!found[i][d]) continue;
      sum += weights[i] * found[i][d];
      got += weights[i];
      if (inTitle[i][d]) titleSum++;
    }
    const cover = got / total;
    if (!sum) continue;
    const item = index.items[d];
    // Una persona solo sale si se busca su nombre, no por un parecido
    if (item.k === "miembro" && sum / got < 0.78) continue;
    let score = (sum / total) * (0.55 + 0.45 * cover);
    const title = index.titles[d];
    if (phrase.length >= 3) {
      if (title === phrase || title.replace(/^\d+ /, "") === phrase) score += 0.5;
      else if (title.startsWith(phrase) || title.replace(/^\d+ /, "").startsWith(phrase)) score += 0.32;
      else if (` ${title}`.includes(` ${phrase}`)) score += 0.26;
    }
    score += 0.14 * Math.min(1, titleSum / index.counts[d]) + KIND_BONUS[item.k];
    all.push({ cover, item, score, w: [...new Set(wordsHit[d])].map((id) => index.vocab[id].w), full: cover > 0.85 });
  }
  // Lo que solo acierta una palabra sin importancia, únicamente si no hay nada mejor
  const good = all.filter((h) => h.cover >= 0.28);
  const hits: Hit[] = (good.length ? good : all).map(({ item, score, w, full }) => ({ item, score, w, full }));
  hits.sort((a, b) => b.score - a.score);
  if (!hits.length) return [];
  // Lo que se parece mucho menos que lo primero solo estorba
  const floor = Math.max(good.length ? 0.24 : 0, hits[0].score * 0.45);
  return hits.filter((h) => h.score >= floor).slice(0, limit);
}

/**
 * Lo que se busca dentro del texto de las clases: por cada palabra, sus formas posibles (bien escrita, raíz y sinónimos).
 * Las de relleno no se buscan, salvo que no haya otras.
 */
export function textTerms(index: Index, query: string): { forms: string[]; weight: number }[] {
  const all = queryWords(query).flatMap((w) => unglue(index, w)).filter((w) => w.length > 2 || /\d/.test(w));
  const main = all.filter((w) => !SOFT.has(w));
  return (main.length ? main : all).slice(0, 6).map((w) => {
    const forms = new Set<string>();
    const sims = [...similar(index, w, false)].sort((a, b) => b[1] - a[1]);
    if (!sims.length || sims[0][1] >= 0.97 || sims[0][1] < 0.5) forms.add(stem(w));
    for (const [id, s] of sims.slice(0, 4)) if (s >= 0.97 || (s >= 0.55 && s >= sims[0][1] - 0.04)) forms.add(index.vocab[id].stem);
    for (const s of SYN.get(w) ?? []) if (s.length > 3) forms.add(stem(s));
    return { forms: [...forms].filter((f) => f.length > 1).slice(0, 14), weight: w.length > 4 ? 1 : 0.8 };
  });
}

/** Junta lo encontrado por el título con lo encontrado dentro de las clases, sin repetir y sin mover lo que ya acierta de lleno. */
export function blend(titles: Hit[], inside: Hit[], limit = 30): Hit[] {
  const strong = titles.filter((h) => h.full && h.score >= 0.62);
  const weak = titles.filter((h) => !(h.full && h.score >= 0.62));
  const out: Hit[] = [];
  const seen = new Set<string>();
  const put = (h: Hit) => {
    const key = `${h.item.k}:${h.item.id}`;
    if (!seen.has(key) && out.length < limit) {
      seen.add(key);
      out.push(h);
    }
  };
  strong.forEach(put);
  // El resto, por turnos: uno por título, uno de dentro
  const deep = inside.filter((h) => h.full);
  for (let i = 0; i < Math.max(weak.length, deep.length); i++) {
    if (weak[i]) put(weak[i]);
    if (deep[i]) put(deep[i]);
  }
  inside.forEach(put);
  return out;
}
