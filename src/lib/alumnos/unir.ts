import type { Alumno, Datos, Estado, Pago } from "./tipos";

/**
 * Junta lo que dicen Skool y Stripe de cada persona (alumnos.paumartifelip.com). Sin base de datos ni red: lo usan igual
 * la web y scripts/alumnos.mjs. Se une por correo; si Skool no enseña el correo (invitados), por el nombre, y se avisa.
 */
export type FilaSkool = {
  usuario: string;
  nombre: string;
  email: string;
  /** Primera vez que entró y última vez que se le aceptó (ISO) */
  creado: string;
  aceptado: string | null;
  /** Céntimos de dólar pagados dentro de Skool */
  total: number;
  precio: number | null;
  moneda: string | null;
  cada: "mes" | "año" | null;
  renueva: string | null;
  visto: string | null;
  lugar: string;
  origen: string | null;
  baja: string | null;
  dentro: boolean;
};
export type Cobro = { id: string; dia: string; importe: number; moneda: string; cliente: string | null; pi: string | null; email: string; nombre: string };
export type Suscripcion = { id: string; cliente: string; email: string; nombre: string; estado: string; desde: string; fin: string | null; renueva: string | null; producto: string; precio: number; moneda: string; cada: "mes" | "año"; descuento: boolean };
export type Venta = { pi: string | null; sub: string | null; cliente: string | null; producto: string; email: string; nombre: string };
export type Stripe = { al: string; cobros: Cobro[]; suscripciones: Suscripcion[]; ventas: Venta[] };
/** `uniones`: correo de Stripe → usuario de Skool, para quien paga con otro nombre. `fueraDeLista`: nombres y correos que no son alumnos (las cuentas del propio Pau) */
export type Skool = { al: string; filas: FilaSkool[]; fueraDeLista: string[]; uniones: Record<string, string> };

/** Lo que es la escuela: «Skool 49», «Heidi Especial Skool», «Escuela…», «La Pandilla de Pau». El resto (consultorías, otras webs…) no se suma. */
const ES_ESCUELA = /skool|escuela|pandilla de pau/i;
const DE_POR_VIDA = /de por vida/i;

export const llano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const correo = (s: string) => s.trim().toLowerCase();

/** ¿Son la misma persona? Dos o más palabras del nombre corto están en el largo («Ana Ruiz» ~ «Ana María Ruiz Pérez»). */
function mismoNombre(a: string, b: string) {
  const [x, y] = [a, b].map((s) => [...new Set(llano(s).split(" ").filter((w) => w.length > 2))]).sort((p, q) => p.length - q.length);
  return x.length >= 2 && x.every((w) => y.includes(w));
}

const simbolo: Record<string, string> = { usd: "$", eur: "€", mxn: "$ MXN", cop: "$ COP" };
export const dinero = (cent: number, moneda: string) => {
  const n = cent / 100;
  return `${n.toLocaleString("es-ES", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2, useGrouping: "always" as never })} ${simbolo[moneda] ?? moneda.toUpperCase()}`;
};

const fecha = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

type Persona = { nombres: string[]; emails: Set<string>; clientes: Set<string>; filas: FilaSkool[]; subs: Suscripcion[]; pagos: (Pago & { escuela: boolean })[]; porNombre: boolean; aMano: boolean };

export function unir(skool: Skool, stripe: Stripe, cambio: Record<string, number>): Datos {
  const usd = (cent: number, moneda: string) => Math.round(cent * (moneda === "usd" ? 1 : (cambio[moneda] ?? 0)));
  const gente: Persona[] = [];
  const nueva = (): Persona => {
    const p: Persona = { nombres: [], emails: new Set(), clientes: new Set(), filas: [], subs: [], pagos: [], porNombre: false, aMano: false };
    gente.push(p);
    return p;
  };

  for (const f of skool.filas) {
    const p = (f.email && gente.find((x) => x.emails.has(correo(f.email)))) || nueva();
    p.filas.push(f);
    p.nombres.push(f.nombre);
    if (f.email) p.emails.add(correo(f.email));
  }

  /** La persona de Stripe: mismo cliente, mismo correo o, si no, mismo nombre que alguien de Skool (solo si no hay dos posibles). */
  const busca = (cliente: string | null, email: string, nombre: string): Persona => {
    const e = correo(email);
    let p = gente.find((x) => (cliente && x.clientes.has(cliente)) || (e && x.emails.has(e)));
    if (!p && skool.uniones[e]) {
      p = gente.find((x) => x.filas.some((f) => f.usuario === skool.uniones[e]));
      if (p) p.aMano = true;
    }
    if (!p && nombre) {
      // Primero el nombre idéntico; si no, el parecido, y solo si no hay dos posibles
      const igual = gente.filter((x) => x.nombres.some((y) => llano(y) === llano(nombre)));
      const n = igual.length ? igual : gente.filter((x) => x.nombres.some((y) => mismoNombre(y, nombre)));
      if (n.length === 1) {
        p = n[0];
        if (p.filas.length && !igual.length) p.porNombre = true;
      }
    }
    p ??= nueva();
    if (cliente) p.clientes.add(cliente);
    if (e) p.emails.add(e);
    if (nombre && !p.nombres.length) p.nombres.push(nombre);
    return p;
  };

  for (const s of stripe.suscripciones) busca(s.cliente, s.email, s.nombre).subs.push(s);

  const porPi = new Map(stripe.ventas.filter((v) => v.pi).map((v) => [v.pi as string, v]));
  const fuera = new Map<string, { ventas: number; usd: number }>();
  for (const c of [...stripe.cobros].sort((a, b) => a.dia.localeCompare(b.dia))) {
    if (c.importe <= 0) continue;
    const venta = c.pi ? porPi.get(c.pi) : undefined;
    const suyas = stripe.suscripciones.filter((s) => c.cliente && s.cliente === c.cliente && s.desde <= c.dia);
    // El cobro de un plan: el del mismo precio; si no, el que estaba vivo ese día
    const sub = venta ? undefined : (suyas.find((s) => s.precio === c.importe && s.moneda === c.moneda) ?? suyas.find((s) => !s.fin || s.fin >= c.dia) ?? suyas.at(-1));
    const producto = venta?.producto ?? sub?.producto ?? "Sin nombre en Stripe";
    if (!ES_ESCUELA.test(producto)) {
      const x = fuera.get(producto) ?? { ventas: 0, usd: 0 };
      fuera.set(producto, { ventas: x.ventas + 1, usd: x.usd + usd(c.importe, c.moneda) });
      continue;
    }
    busca(c.cliente, venta?.email || c.email, venta?.nombre || c.nombre).pagos.push({ dia: c.dia, importe: c.importe, moneda: c.moneda, usd: usd(c.importe, c.moneda), producto, escuela: true });
  }

  const noAlumno = new Set(skool.fueraDeLista.map(llano));
  const alumnos: Alumno[] = [];
  gente.forEach((p, i) => {
    const subs = p.subs.filter((s) => ES_ESCUELA.test(s.producto));
    if (!p.filas.length && !subs.length && !p.pagos.length) return;
    if ([...p.nombres, ...p.emails].some((x) => noAlumno.has(llano(x)))) return;
    const dentro = p.filas.find((f) => f.dentro);
    const vivas = subs.filter((s) => ["active", "trialing", "past_due", "unpaid"].includes(s.estado));
    const sk = p.filas.find((f) => f.dentro && f.precio);
    const totalSkool = p.filas.reduce((n, f) => n + f.total, 0);
    const totalStripe = p.pagos.reduce((n, x) => n + x.usd, 0);
    // Con descuento, lo que paga de verdad es lo último que se le cobró
    const real = (s: Suscripcion) => (s.descuento ? (p.pagos.filter((x) => x.producto === s.producto).at(-1)?.importe ?? 0) : s.precio);
    const alMes = (cent: number, moneda: string, cada: "mes" | "año" | null) => Math.round(usd(cent, moneda) / (cada === "año" ? 12 : 1));
    const viva = vivas[0];
    const ultimaFila = [...p.filas].sort((a, b) => (b.baja ?? "9").localeCompare(a.baja ?? "9"))[0];
    const ultimaSub = [...subs].sort((a, b) => b.desde.localeCompare(a.desde))[0];
    const vida = p.pagos.some((x) => DE_POR_VIDA.test(x.producto));
    // Quien paga todos los meses a mano, sin plan automático: 3 pagos iguales o más y el último hace menos de 40 días
    const ultimo = p.pagos.at(-1);
    const iguales = ultimo ? p.pagos.filter((x) => x.importe === ultimo.importe && x.moneda === ultimo.moneda) : [];
    const manual = !sk && !viva && dentro && ultimo && iguales.length >= 3 && Date.parse(stripe.al) - Date.parse(ultimo.dia) < 40 * 864e5 ? ultimo : undefined;
    const falla = vivas.some((s) => s.estado === "past_due" || s.estado === "unpaid");
    const mensual = falla ? 0 : (manual?.usd ?? 0) + (sk ? alMes(sk.precio!, sk.moneda!, sk.cada) : 0) + vivas.reduce((n, s) => n + alMes(real(s), s.moneda, s.cada), 0);

    const estado: Estado = falla ? "fallo" : sk || viva || manual ? "paga" : dentro ? (totalSkool + totalStripe > 0 ? "unico" : "gratis") : vida ? "unico" : "baja";
    const activo = estado === "paga" || estado === "fallo";
    const deSkool = !!sk || (!viva && !ultimaSub && !p.pagos.length && totalSkool > 0) || (!viva && !!ultimaFila?.precio);
    const [precio, moneda, cada] = sk ? [sk.precio, sk.moneda, sk.cada]
      : viva ? [real(viva), viva.moneda, viva.cada]
      : manual ? [manual.importe, manual.moneda, "mes" as const]
      : activo || estado === "baja" ? (ultimaFila?.precio ? [ultimaFila.precio, ultimaFila.moneda, ultimaFila.cada] : ultimaSub ? [ultimaSub.precio, ultimaSub.moneda, ultimaSub.cada] : [null, null, null])
      : [null, null, null];
    const plan = cada && precio !== null && moneda ? `${dinero(precio, moneda)} al ${cada}`
      : ultimo && p.pagos.length === 1 && !totalSkool ? `Un solo pago de ${dinero(ultimo.importe, ultimo.moneda)}`
      : estado === "unico" ? "Pagó antes, ahora sin plan" : "Gratis";

    const primeroStripe = p.pagos[0]?.dia ?? null;
    const primeroSkool = p.filas.filter((f) => f.total > 0).map((f) => (f.aceptado ?? f.creado).slice(0, 10)).sort()[0] ?? null;
    const pagaDesde = [primeroStripe, primeroSkool].filter((x): x is string => !!x).sort()[0] ?? null;
    const entradas = p.filas.map((f) => f.creado.slice(0, 10)).sort();
    const dejo = estado === "unico" && !!dentro && (totalSkool > 0 || p.pagos.length > 1);
    const repetido = p.pagos.find((x, k) => p.pagos.some((y, j) => j > k && y.dia === x.dia && y.producto === x.producto && y.importe === x.importe));
    const nadieEnSkool = !dentro && !!viva;
    const avisos = [
      estado === "fallo" && "El último cobro ha fallado: escríbele para que cambie la tarjeta.",
      sk && viva && "Paga dos veces: en Skool y en Stripe.",
      vivas.length > 1 && `Tiene ${vivas.length} planes activos en Stripe a la vez: puede que le estés cobrando de más.`,
      dejo && `${ultimo ? `Su último pago en Stripe fue el ${fecha(ultimo.dia)}` : "Pagó dentro de Skool"}. Ahora no tiene plan y sigue dentro de Skool.`,
      manual && "Paga cada mes a mano, sin cobro automático.",
      repetido && `Tiene cobros repetidos el ${fecha(repetido.dia)}.`,
      p.aMano && "Paga con otro nombre o correo. Lo he unido por las pistas que hay: confírmalo.",
      nadieEnSkool && !/membres/i.test(viva.producto) && "Paga en Stripe, pero no lo encuentro entre los miembros de Skool.",
      p.porNombre && "El nombre en Skool y en Stripe se parece, pero no es idéntico. Confirma que es la misma persona.",
      activo && precio === 0 && "Tiene plan, pero no ha pagado nada todavía.",
    ].filter(Boolean) as string[];

    alumnos.push({
      id: `a${i}`,
      nombre: p.nombres[0] || [...p.emails][0] || "Sin nombre",
      emails: [...p.emails],
      estado,
      fuente: activo ? (sk ? "Skool" : "Stripe") : totalSkool + totalStripe === 0 ? null : deSkool ? "Skool" : "Stripe",
      plan, cada, precio, moneda, mensual,
      total: totalSkool + totalStripe, totalSkool, totalStripe,
      entro: entradas[0] ?? null,
      pagaDesde,
      renueva: sk?.renueva ?? viva?.renueva ?? null,
      baja: estado === "baja" ? (ultimaSub?.fin && ultimaSub.fin > (ultimaFila?.baja ?? "") ? ultimaSub.fin : (ultimaFila?.baja ?? ultimaSub?.fin ?? null)) : null,
      visto: p.filas.map((f) => f.visto).filter((x): x is string => !!x).sort().at(-1) ?? null,
      origen: p.filas.map((f) => f.origen).find(Boolean) ?? null,
      lugar: p.filas.map((f) => f.lugar).find(Boolean) || null,
      enSkool: !!dentro,
      pagos: p.pagos.map(({ dia, importe, moneda: m, usd: u, producto }) => ({ dia, importe, moneda: m, usd: u, producto })),
      aviso: avisos.join(" ") || null,
    });
  });

  return { alumnos, skoolAl: skool.al, stripeAl: stripe.al, cambio, fuera: [...fuera].map(([producto, x]) => ({ producto, ...x })).sort((a, b) => b.usd - a.usd) };
}
