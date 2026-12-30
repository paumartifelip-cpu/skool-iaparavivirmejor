"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { Alumno } from "@/lib/alumnos/tipos";
import { Etiqueta } from "./piezas";
import { conPlan, cuantos, dinero, fecha, nombreDe, precioDe, tiempo } from "./util";

function Dato({ nombre, children }: { nombre: string; children: ReactNode }) {
  return <div><dt>{nombre}</dt><dd>{children}</dd></div>;
}

/** Todo lo que se sabe de un alumno. */
export default function Ficha({ a, hoy, cerrar }: { a: Alumno; hoy: string; cerrar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const hasta = a.estado === "baja" && a.baja ? a.baja : hoy;
  const hace = (d: string) => (d > hasta ? null : <small>{a.estado === "baja" && a.baja ? `${tiempo(d, hasta)} hasta que se fue` : d === hoy ? "hoy" : `hace ${tiempo(d, hasta)}`}</small>);
  const pagos = [...a.pagos].sort((x, y) => (x.dia < y.dia ? 1 : -1));
  const precio = precioDe(a);
  return (
    <dialog ref={ref} className="al-dialog" aria-labelledby="al-ficha" onClose={cerrar} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <div className="al-sheet">
        <header>
          <h2 id="al-ficha">{nombreDe(a)}</h2>
          <button type="button" className="al-x" aria-label="Cerrar" onClick={() => ref.current?.close()}>✕</button>
        </header>
        <Etiqueta estado={a.estado} />
        {a.aviso && <p className="al-warn"><b>Para mirar:</b> {a.aviso}</p>}

        <div className="al-paid">
          <span>Ha pagado en total</span>
          <b>{dinero(a.total)}</b>
          {a.total !== 0 && <span>{dinero(a.totalSkool)} en Skool y {dinero(a.totalStripe)} en Stripe</span>}
        </div>

        <dl>
          <Dato nombre="Plan">{a.plan}</Dato>
          {precio && precio.replace(/\s/g, " ") !== a.plan.replace(/\s/g, " ") && <Dato nombre="Precio">{precio}</Dato>}
          {a.fuente && <Dato nombre={conPlan(a) ? "Paga en" : "Pagó en"}>{a.fuente}</Dato>}
          {a.mensual > 0 && <Dato nombre="Da al mes">{dinero(a.mensual)}{a.cada === "año" && <small>su pago del año, entre 12</small>}</Dato>}
          <Dato nombre="Entró">{fecha(a.entro)}{a.entro && hace(a.entro)}</Dato>
          <Dato nombre={conPlan(a) ? "Paga desde" : "Primer pago"}>{a.pagaDesde ? fecha(a.pagaDesde) : a.total > 0 ? "No se sabe" : "Nunca ha pagado"}{a.pagaDesde && hace(a.pagaDesde)}</Dato>
          {conPlan(a) && <Dato nombre="Próximo cobro">{fecha(a.renueva)}{a.renueva && <small>{a.renueva === hoy ? "hoy" : a.renueva > hoy ? `dentro de ${tiempo(hoy, a.renueva)}` : "esa fecha ya pasó"}</small>}</Dato>}
          {a.estado === "baja" && <Dato nombre="Se fue">{fecha(a.baja)}</Dato>}
          <Dato nombre="Última visita">{fecha(a.visto)}{a.visto && a.visto <= hoy && <small>{a.visto === hoy ? "hoy" : `hace ${tiempo(a.visto, hoy)}`}</small>}</Dato>
          <Dato nombre="Llegó por">{a.origen ?? "No se sabe"}</Dato>
          <Dato nombre="Lugar">{a.lugar ?? "No se sabe"}</Dato>
          <Dato nombre="Está en Skool">{a.enSkool ? "Sí" : "No"}</Dato>
        </dl>

        <h3>{a.emails.length > 1 ? "Correos" : "Correo"}</h3>
        {a.emails.length ? <ul className="al-mails">{a.emails.map((m) => <li key={m}><a href={`mailto:${m}`}>{m}</a></li>)}</ul> : <p className="al-mute">No se sabe.</p>}

        <h3>Pagos en Stripe{pagos.length > 0 && ` (${pagos.length})`}</h3>
        {pagos.length > 0 ? (
          <ul className="al-pays">
            {pagos.map((p, i) => (
              <li key={i}>
                <span>{fecha(p.dia)}<small>{p.producto}</small></span>
                <b>{dinero(p.importe, p.moneda)}{p.moneda.toLowerCase() !== "usd" && <small>unos {dinero(p.usd)}</small>}</b>
              </li>
            ))}
          </ul>
        ) : <p className="al-mute">No tiene ninguno.</p>}
        {a.totalSkool > 0 && <p className="al-mute">De Skool solo se sabe el total ({dinero(a.totalSkool)}), no cada pago.</p>}
        {pagos.length > 1 && <p className="al-mute">Son {cuantos(pagos.length, "pago", "pagos")}, del más nuevo al más antiguo.</p>}
      </div>
    </dialog>
  );
}
