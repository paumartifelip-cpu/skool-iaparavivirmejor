/** alumnos.paumartifelip.com (Pau, 30-12-2026): quién paga, cuánto, qué plan y desde cuándo. Solo la ve Pau. */
export type Estado = "paga" | "fallo" | "unico" | "gratis" | "baja";
export type Fuente = "Skool" | "Stripe";

export type Pago = {
  /** AAAA-MM-DD */
  dia: string;
  /** Céntimos, en su moneda, ya sin lo devuelto */
  importe: number;
  moneda: string;
  /** Céntimos de dólar (aproximado si no era en dólares) */
  usd: number;
  producto: string;
};

export type Alumno = {
  id: string;
  nombre: string;
  emails: string[];
  /** «paga»: tiene un plan de pago activo. «fallo»: activo, pero el último cobro ha fallado. «unico»: no tiene plan, pero compró una vez y tiene acceso (sigue en Skool o compró «de por vida»). «gratis»: está dentro sin haber pagado nunca. «baja»: ya no está. */
  estado: Estado;
  /** Dónde paga ahora (o dónde pagó por última vez). null: nunca ha pagado */
  fuente: Fuente | null;
  /** «59 $ al mes», «299 $ al año», «Gratis»… Es la etiqueta para agrupar por plan */
  plan: string;
  cada: "mes" | "año" | null;
  /** Lo que se le cobra cada vez, en céntimos de su moneda */
  precio: number | null;
  moneda: string | null;
  /** Lo que aporta al mes en céntimos de dólar (el anual, entre 12). 0 si no paga ahora */
  mensual: number;
  /** Todo lo que ha pagado, en céntimos de dólar, y de dónde sale */
  total: number;
  totalSkool: number;
  totalStripe: number;
  /** Día en que entró en Skool (AAAA-MM-DD) */
  entro: string | null;
  /** Día desde el que paga, o de su primer pago */
  pagaDesde: string | null;
  /** Próximo cobro */
  renueva: string | null;
  /** Día en que se fue */
  baja: string | null;
  /** Última vez que entró en Skool */
  visto: string | null;
  /** «YouTube», «Directo», «Skool», «Invitación», «Recomendado»… */
  origen: string | null;
  lugar: string | null;
  /** Está en la lista de miembros de Skool */
  enSkool: boolean;
  /** Pagos uno a uno (solo los de Stripe: Skool solo da el total) */
  pagos: Pago[];
  /** Algo que Pau debería mirar: «Paga en Stripe y no está en Skool», «Unido por el nombre, no por el correo»… */
  aviso: string | null;
};

export type Datos = {
  alumnos: Alumno[];
  /** Momento de los datos de cada sitio (ISO) */
  skoolAl: string;
  stripeAl: string;
  /** Cuántos dólares vale 1 unidad de cada moneda («eur»: 1.1…) */
  cambio: Record<string, number>;
  /** Ventas de Stripe que no son de la escuela y no se han sumado (consultorías, otros productos…) */
  fuera: { producto: string; ventas: number; usd: number }[];
};
