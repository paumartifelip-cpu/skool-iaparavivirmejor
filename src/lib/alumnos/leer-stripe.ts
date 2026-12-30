import type { Cobro, Stripe, Suscripcion, Venta } from "./unir";

/**
 * Lee de Stripe lo que hace falta para alumnos.paumartifelip.com: cobros, suscripciones y qué se vendió en cada enlace de pago.
 * Solo peticiones de lectura. `get` es quien llama a Stripe (la web usa src/lib/billing/stripe.ts).
 */
type Obj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Pagina = { data: Obj[]; has_more: boolean };
export type Get = (path: string, params: Record<string, unknown>) => Promise<Pagina>;

const dia = (seg: number | null | undefined) => (seg ? new Date(seg * 1000).toISOString().slice(0, 10) : null);
const idDe = (x: unknown): string | null => (typeof x === "string" ? x : ((x as Obj | null)?.id ?? null));

export const cobro = (c: Obj): Cobro => ({
  id: c.id,
  dia: dia(c.created)!,
  importe: (c.amount_captured ?? c.amount) - (c.amount_refunded ?? 0),
  moneda: c.currency,
  cliente: idDe(c.customer),
  pi: idDe(c.payment_intent),
  email: c.billing_details?.email || c.receipt_email || "",
  nombre: c.billing_details?.name || "",
});

export function suscripcion(s: Obj, productos: Map<string, string>): Suscripcion | null {
  const it = s.items?.data?.[0];
  const cada = it?.price?.recurring?.interval;
  if (cada !== "month" && cada !== "year") return null;
  return {
    id: s.id,
    cliente: idDe(s.customer)!,
    email: s.customer?.email ?? "",
    nombre: s.customer?.name ?? "",
    estado: s.status,
    desde: dia(s.start_date ?? s.created)!,
    fin: dia(s.ended_at),
    renueva: s.ended_at || s.cancel_at_period_end ? null : dia(it.current_period_end ?? s.current_period_end),
    producto: productos.get(idDe(it.price.product) ?? "") ?? "Sin nombre en Stripe",
    precio: (it.price.unit_amount ?? 0) * (it.quantity ?? 1),
    moneda: it.price.currency,
    cada: cada === "month" ? "mes" : "año",
    descuento: !!s.discounts?.length || !!s.discount,
  };
}

export const venta = (v: Obj): Venta => ({
  pi: idDe(v.payment_intent),
  sub: idDe(v.subscription),
  cliente: idDe(v.customer),
  producto: v.line_items?.data?.[0]?.description ?? "Sin nombre en Stripe",
  email: v.customer_details?.email ?? "",
  nombre: v.customer_details?.name ?? "",
});

/** Junta las páginas ya leídas (la web y el script llegan aquí por caminos distintos). */
export function componer(al: string, cobros: Obj[], subs: Obj[], ventas: Obj[], productos: Obj[]): Stripe {
  const nombres = new Map(productos.map((p) => [p.id as string, p.name as string]));
  return {
    al,
    cobros: cobros.filter((c) => c.status === "succeeded" && c.captured !== false).map(cobro).filter((c) => c.importe > 0),
    suscripciones: subs.map((s) => suscripcion(s, nombres)).filter((s): s is Suscripcion => !!s && s.estado !== "incomplete" && s.estado !== "incomplete_expired"),
    ventas: ventas.map(venta).filter((v) => v.pi),
  };
}

async function todo(get: Get, path: string, params: Record<string, unknown>) {
  const out: Obj[] = [];
  let tras: string | undefined;
  for (let i = 0; i < 40; i++) {
    const r = await get(path, { limit: 100, ...params, starting_after: tras });
    out.push(...r.data);
    if (!r.has_more || !r.data.length) return out;
    tras = r.data.at(-1)!.id;
  }
  // Mejor avisar que enseñar totales incompletos
  throw new Error(`Hay demasiados datos en ${path}`);
}

export async function leerStripe(get: Get): Promise<Stripe> {
  const al = new Date().toISOString();
  const [cobros, subs, ventas, productos] = await Promise.all([
    todo(get, "/v1/charges", {}),
    todo(get, "/v1/subscriptions", { status: "all", expand: ["data.customer"] }),
    todo(get, "/v1/checkout/sessions", { status: "complete", expand: ["data.line_items"] }),
    todo(get, "/v1/products", {}),
  ]);
  return componer(al, cobros, subs, ventas, productos);
}
