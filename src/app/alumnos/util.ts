import type { Alumno, Datos, Estado } from "@/lib/alumnos/tipos";

/* ——— Palabras ——— */
export const ESTADO: Record<Estado, { texto: string; signo: string }> = {
  paga: { texto: "Paga", signo: "✓" },
  fallo: { texto: "Cobro fallido", signo: "!" },
  unico: { texto: "Pagó una vez", signo: "1" },
  gratis: { texto: "Gratis", signo: "0" },
  baja: { texto: "Se fue", signo: "✕" },
};
/** Con plan: se le cobra cada mes o cada año, aunque el último cobro haya fallado. */
export const conPlan = (a: Alumno) => a.estado === "paga" || a.estado === "fallo";
export const SIN_ORIGEN = "No se sabe";
export const origenDe = (a: Alumno) => a.origen || SIN_ORIGEN;
export const nombreDe = (a: Alumno) => a.nombre.trim() || a.emails[0] || "Sin nombre";
export const cuantos = (n: number, uno: string, varios: string) => `${miles(n)} ${n === 1 ? uno : varios}`;
export const plano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/* ——— Dinero (siempre llega en céntimos) ——— */
const miles = (n: number) => String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, ".");
const SIGNO: Record<string, string> = { usd: "$", eur: "€", gbp: "£" };
/** «59 $», «24,99 $», «1.234 $». Las sumas grandes van sin céntimos. */
export function dinero(centimos: number, moneda: string | null = "usd", redondo = false) {
  const c = Math.round(centimos);
  const signo = SIGNO[(moneda || "usd").toLowerCase()] ?? (moneda || "").toUpperCase();
  const abs = Math.abs(c);
  const entero = redondo || abs % 100 === 0;
  const texto = entero ? miles(Math.round(abs / 100)) : `${miles(Math.floor(abs / 100))},${String(abs % 100).padStart(2, "0")}`;
  return `${c < 0 && texto !== "0" ? "-" : ""}${texto}\u00a0${signo}`;
}
/** Lo que entra de verdad cada mes: solo quien paga mes a mes y está al día. Los anuales van aparte. */
export const mesAMes = (l: Alumno[]) => l.filter((a) => a.estado === "paga" && a.cada === "mes");
export const suma = (l: Alumno[], de: (a: Alumno) => number) => l.reduce((n, a) => n + de(a), 0);
export const porCiento = (n: number, de: number) => (de > 0 ? Math.round((n / de) * 100) : 0);
/** Lo que entrará en el próximo cobro, en céntimos de dólar */
export function proximoUsd(a: Alumno, cambio: Datos["cambio"]) {
  const m = (a.moneda || "usd").toLowerCase();
  const vale = m === "usd" ? 1 : cambio[m];
  if (a.precio !== null && vale) return Math.round(a.precio * vale);
  return a.mensual * (a.cada === "año" ? 12 : 1);
}
export const precioDe = (a: Alumno) => (a.precio === null ? null : `${dinero(a.precio, a.moneda)}${a.cada ? (a.cada === "año" ? " al año" : " al mes") : ""}`);

/* ——— Fechas (texto AAAA-MM-DD, sin horas ni husos) ——— */
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MES_LARGO = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const partes = (d: string) => d.slice(0, 10).split("-").map(Number);
const utc = (d: string) => { const [y, m, dd] = partes(d); return Date.UTC(y, m - 1, dd); };
/** «30 dic 2026» */
export function fecha(d: string | null) {
  if (!d) return "No se sabe";
  const [y, m, dd] = partes(d);
  return `${dd}\u00a0${MES[m - 1]}\u00a0${y}`;
}
/** «Mayo de 2026», a partir de AAAA-MM */
export function mesLargo(m: string) {
  const [y, n] = m.split("-").map(Number);
  const t = MES_LARGO[n - 1];
  return `${t[0].toUpperCase()}${t.slice(1)} de ${y}`;
}
export const masDias = (d: string, n: number) => new Date(utc(d) + n * 864e5).toISOString().slice(0, 10);
export const diasEntre = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 864e5);
export function diaCercano(d: string, hoy: string) {
  const n = diasEntre(hoy, d);
  if (n === 0) return "Hoy";
  if (n === 1) return "Mañana";
  const s = DIA[new Date(utc(d)).getUTCDay()];
  return s[0].toUpperCase() + s.slice(1);
}
/** «1 año y 3 meses», «5 meses», «12 días» */
export function tiempo(desde: string, hasta: string) {
  const dias = diasEntre(desde, hasta);
  if (dias < 1) return "menos de 1 día";
  const [y1, m1, d1] = partes(desde);
  const [y2, m2, d2] = partes(hasta);
  const meses = (y2 - y1) * 12 + m2 - m1 - (d2 < d1 ? 1 : 0);
  if (meses < 1) return cuantos(dias, "día", "días");
  const a = Math.floor(meses / 12);
  const m = meses % 12;
  return [a && cuantos(a, "año", "años"), m && cuantos(m, "mes", "meses")].filter(Boolean).join(" y ");
}
/** Los meses seguidos entre dos (AAAA-MM), del último al primero, sin saltarse los vacíos */
export function mesesEntre(primero: string, ultimo: string) {
  const l: string[] = [];
  let [y, m] = ultimo.split("-").map(Number);
  for (let i = 0; i < 600; i++) {
    const k = `${y}-${String(m).padStart(2, "0")}`;
    if (k < primero) break;
    l.push(k);
    if (--m === 0) { m = 12; y--; }
  }
  return l;
}

/* ——— Grupos, filtros y orden ——— */
export const GRUPOS = [
  { id: "plan", texto: "Con plan", es: conPlan },
  { id: "fallo", texto: "Cobro fallido", es: (a: Alumno) => a.estado === "fallo" },
  { id: "unico", texto: "Pagó una vez", es: (a: Alumno) => a.estado === "unico" },
  { id: "gratis", texto: "Gratis", es: (a: Alumno) => a.estado === "gratis" },
  { id: "baja", texto: "Se fue", es: (a: Alumno) => a.estado === "baja" },
  { id: "todos", texto: "Todos", es: () => true },
];
export const ORDENES = [
  { id: "mas", texto: "Ha pagado más" },
  { id: "menos", texto: "Ha pagado menos" },
  { id: "mes", texto: "Paga más al mes" },
  { id: "primero", texto: "Entró primero" },
  { id: "ultimo", texto: "Entró último" },
  { id: "cobro", texto: "Próximo cobro" },
  { id: "ausente", texto: "Hace más que no entra" },
];
const hace = (d: string | null, hoy: string, n: number) => !!d && diasEntre(d, hoy) <= n;
const enDias = (a: Alumno, hoy: string, n: number) => conPlan(a) && !!a.renueva && a.renueva >= hoy && diasEntre(hoy, a.renueva) <= n;
/** Los filtros de elegir una respuesta. El id es también su nombre en la dirección de la página. */
export const FILTROS: { id: string; nombre: string; opciones: { id: string; texto: string; es: (a: Alumno, hoy: string) => boolean }[] }[] = [
  { id: "paga", nombre: "Cuánto paga al mes", opciones: [
    { id: "30", texto: "Menos de 30 $", es: (a) => a.cada === "mes" && conPlan(a) && a.mensual < 3000 },
    { id: "59", texto: "De 30 a 59 $", es: (a) => a.cada === "mes" && conPlan(a) && a.mensual >= 3000 && a.mensual < 6000 },
    { id: "60", texto: "60 $ o más", es: (a) => a.cada === "mes" && conPlan(a) && a.mensual >= 6000 },
  ] },
  { id: "total", nombre: "Cuánto ha pagado en total", opciones: [
    { id: "0", texto: "Nada", es: (a) => a.total <= 0 },
    { id: "99", texto: "Menos de 100 $", es: (a) => a.total > 0 && a.total < 10000 },
    { id: "299", texto: "De 100 a 299 $", es: (a) => a.total >= 10000 && a.total < 30000 },
    { id: "300", texto: "300 $ o más", es: (a) => a.total >= 30000 },
  ] },
  { id: "cobro", nombre: "Próximo cobro", opciones: [
    { id: "7", texto: "En los próximos 7 días", es: (a, hoy) => enDias(a, hoy, 7) },
    { id: "30", texto: "En los próximos 30 días", es: (a, hoy) => enDias(a, hoy, 30) },
    { id: "luego", texto: "Más adelante", es: (a, hoy) => conPlan(a) && !!a.renueva && diasEntre(hoy, a.renueva) > 30 },
  ] },
  { id: "entrada", nombre: "Cuándo entró", opciones: [
    { id: "7", texto: "En los últimos 7 días", es: (a, hoy) => hace(a.entro, hoy, 7) },
    { id: "30", texto: "En los últimos 30 días", es: (a, hoy) => hace(a.entro, hoy, 30) },
    { id: "90", texto: "En los últimos 3 meses", es: (a, hoy) => hace(a.entro, hoy, 90) },
    { id: "antes", texto: "Hace más de 6 meses", es: (a, hoy) => !!a.entro && diasEntre(a.entro, hoy) > 180 },
  ] },
  { id: "visita", nombre: "Última visita a Skool", opciones: [
    { id: "7", texto: "En los últimos 7 días", es: (a, hoy) => hace(a.visto, hoy, 7) },
    { id: "30", texto: "En los últimos 30 días", es: (a, hoy) => hace(a.visto, hoy, 30) },
    { id: "no", texto: "Hace más de 30 días", es: (a, hoy) => !!a.visto && diasEntre(a.visto, hoy) > 30 },
  ] },
  { id: "dentro", nombre: "Está en Skool", opciones: [
    { id: "si", texto: "Sí", es: (a) => a.enSkool },
    { id: "no", texto: "No", es: (a) => !a.enSkool },
  ] },
];
export type Filtros = { q: string; plan: string; fuente: string; cada: string; origen: string; mes: string; mas: Record<string, string> };

export function filtrar(l: Alumno[], f: Filtros, hoy: string) {
  const mas = FILTROS.flatMap((x) => x.opciones.filter((o) => o.id === f.mas[x.id]));
  const palabras = plano(f.q).split(/\s+/).filter(Boolean);
  return l.filter((a) => {
    if (f.plan && a.plan !== f.plan) return false;
    if (f.fuente && (a.fuente ?? "nunca") !== f.fuente) return false;
    if (f.cada && (a.cada ?? "nada") !== f.cada) return false;
    if (f.origen && origenDe(a) !== f.origen) return false;
    if (!mas.every((o) => o.es(a, hoy))) return false;
    if (f.mes && (a.entro?.slice(0, 7) ?? "sin") !== f.mes) return false;
    if (!palabras.length) return true;
    const t = plano(`${a.nombre} ${a.emails.join(" ")}`);
    return palabras.every((p) => t.includes(p));
  });
}

/** Lo que no se sabe va siempre al final, se ordene como se ordene */
const porFecha = (de: (a: Alumno) => string | null, signo: 1 | -1) => (a: Alumno, b: Alumno) => {
  const x = de(a), y = de(b);
  if (!x || !y) return x ? -1 : y ? 1 : 0;
  return x < y ? -signo : x > y ? signo : 0;
};
export function ordenar(l: Alumno[], orden: string) {
  const como: Record<string, (a: Alumno, b: Alumno) => number> = {
    mas: (a, b) => b.total - a.total,
    // Quien nunca ha pagado, al final
    menos: (a, b) => Number(a.total <= 0) - Number(b.total <= 0) || a.total - b.total,
    mes: (a, b) => b.mensual - a.mensual || b.total - a.total,
    primero: porFecha((a) => a.entro, 1),
    ultimo: porFecha((a) => a.entro, -1),
    cobro: porFecha((a) => (conPlan(a) ? a.renueva : null), 1),
    ausente: porFecha((a) => a.visto, 1),
  };
  const f = como[orden] ?? como.mas;
  return [...l].sort((a, b) => f(a, b) || nombreDe(a).localeCompare(nombreDe(b), "es"));
}
export function agrupar<K extends string>(l: Alumno[], de: (a: Alumno) => K | null) {
  const m = new Map<K, Alumno[]>();
  for (const a of l) {
    const k = de(a);
    if (k === null) continue;
    const g = m.get(k);
    if (g) g.push(a); else m.set(k, [a]);
  }
  return m;
}

/* ——— Archivo para Excel ——— */
type Celda = string | number | null;
/** Con ; y con ' delante de lo que Excel tomaría por una fórmula */
export function csv(filas: Celda[][]) {
  const celda = (v: Celda) => {
    let t = v === null ? "" : String(v);
    if (/^\s*[=+\-@]/.test(t) || /^[\t\r\n]/.test(t)) t = `'${t}`;
    return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return "\ufeff" + filas.map((f) => f.map(celda).join(";")).join("\r\n") + "\r\n";
}
export const decimal = (centimos: number | null) => (centimos === null ? "" : (centimos / 100).toFixed(2).replace(".", ","));
export function filasAlumnos(l: Alumno[]): Celda[][] {
  return [
    ["Nombre", "Correos", "Estado", "Plan", "Dónde paga", "Cobro", "Precio", "Moneda", "Al mes (dólares)", "Ha pagado (dólares)", "En Skool (dólares)", "En Stripe (dólares)", "Entró", "Paga desde", "Próximo cobro", "Se fue", "Última visita", "Origen", "Lugar", "Aviso"],
    ...l.map((a) => [a.nombre, a.emails.join(", "), ESTADO[a.estado].texto, a.plan, a.fuente, a.cada && (a.cada === "año" ? "Cada año" : "Cada mes"), decimal(a.precio), a.moneda?.toUpperCase() ?? "", decimal(a.mensual), decimal(a.total), decimal(a.totalSkool), decimal(a.totalStripe), a.entro, a.pagaDesde, a.renueva, a.baja, a.visto, a.origen, a.lugar, a.aviso]),
  ];
}
export function descargar(nombre: string, filas: Celda[][]) {
  const url = URL.createObjectURL(new Blob([csv(filas)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nombre}.csv`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
