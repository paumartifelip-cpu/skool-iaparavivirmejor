"use client";

import { useState } from "react";
import type { Alumno, Datos } from "@/lib/alumnos/tipos";
import { Bajar, Etiqueta, Lista, Vacio, type Ir } from "./piezas";
import { agrupar, conPlan, cuantos, dinero, fecha, filasAlumnos, filtrar, FILTROS, GRUPOS, mesLargo, nombreDe, ORDENES, ordenar, origenDe, proximoUsd, suma, type Filtros } from "./util";

const FUENTES: Record<string, string> = { Skool: "Skool", Stripe: "Stripe", nunca: "Nunca ha pagado" };
const CADAS: Record<string, string> = { mes: "Cada mes", año: "Cada año", nada: "Sin plan" };

/** Listas ya preparadas: cada una pone sus filtros de golpe. */
const ATAJOS: [string, Record<string, string>][] = [
  ["Pagan cada mes", { grupo: "plan", cada: "mes" }],
  ["Pagan cada año", { grupo: "plan", cada: "año" }],
  ["Les toca pagar en 7 días", { grupo: "plan", cobro: "7", orden: "cobro" }],
  ["Entraron este último mes", { grupo: "todos", entrada: "30", orden: "ultimo" }],
  ["Pagan y hace un mes que no entran", { grupo: "plan", visita: "no", orden: "ausente" }],
  ["Han pagado 300 $ o más", { grupo: "todos", total: "300" }],
];
const VACIO = { grupo: null, orden: null, plan: null, fuente: null, cada: null, origen: null, mes: null, ...Object.fromEntries(FILTROS.map((f) => [f.id, null])) };

/** El dato de la derecha cambia según el orden elegido (en el móvil no caben todas las columnas). */
function dato(a: Alumno, orden: string): [string, string] {
  if (orden === "mes") return a.mensual > 0 ? [dinero(a.mensual), "al mes"] : ["0\u00a0$", "al mes"];
  if (orden === "primero" || orden === "ultimo") return a.entro ? [fecha(a.entro), "entró"] : ["Sin fecha", "de entrada"];
  if (orden === "ausente") return a.visto ? [fecha(a.visto), "última visita"] : ["Sin fecha", "de visita"];
  if (orden === "cobro") return conPlan(a) && a.renueva ? [fecha(a.renueva), "próximo cobro"] : ["Sin fecha", "de cobro"];
  return a.total > 0 ? [dinero(a.total), "ha pagado"] : ["0\u00a0$", "nunca ha pagado"];
}

export default function Alumnos({ datos, hoy, ir, abrir, grupo, orden, filtros, buscar }: {
  datos: Datos; hoy: string; ir: Ir; abrir: (a: Alumno) => void;
  grupo: string; orden: string; filtros: Filtros; buscar: (q: string) => void;
}) {
  const [mas, setMas] = useState(false);
  const f = filtros;
  const todos = filtrar(datos.alumnos, f, hoy);
  const lista = ordenar(todos.filter(GRUPOS.find((g) => g.id === grupo)!.es), orden);
  const planes = [...agrupar(datos.alumnos, (a) => a.plan)].sort((a, b) => b[1].length - a[1].length).map(([p]) => p);
  const origenes = [...agrupar(datos.alumnos, origenDe)].sort((a, b) => b[1].length - a[1].length).map(([id]) => ({ id, texto: id }));
  const puestos = [
    f.plan && { k: "plan", t: `Plan: ${f.plan}` },
    f.fuente && { k: "fuente", t: `Dónde paga: ${FUENTES[f.fuente]}` },
    f.cada && { k: "cada", t: `Cobro: ${CADAS[f.cada]}` },
    f.origen && { k: "origen", t: `Llegó por: ${f.origen}` },
    f.mes && { k: "mes", t: f.mes === "sin" ? "Sin fecha de entrada" : `Entró en ${mesLargo(f.mes).toLowerCase()}` },
    ...FILTROS.map((x) => { const o = x.opciones.find((y) => y.id === f.mas[x.id]); return o && { k: x.id, t: `${x.nombre}: ${o.texto.toLowerCase()}` }; }),
  ].filter((x) => !!x);
  const quitar = () => { buscar(""); ir({ grupo }, true); };
  const conCuota = lista.filter(conPlan);
  const alMes = suma(conCuota.filter((a) => a.cada === "mes"), (a) => a.mensual);
  const alAño = suma(conCuota.filter((a) => a.cada === "año"), (a) => proximoUsd(a, datos.cambio));
  const cuotas = [alMes > 0 && `${dinero(alMes, "usd", true)} cada mes`, alAño > 0 && `${dinero(alAño, "usd", true)} cada año`].filter(Boolean).join(" y ");
  const elegir = (k: string, nombre: string, valor: string, opciones: { id: string; texto: string }[]) => (
    <label key={k} className="al-field"><span>{nombre}</span>
      <select value={valor} onChange={(e) => ir({ [k]: e.target.value })}><option value="">Todos</option>{opciones.map((o) => <option key={o.id} value={o.id}>{o.texto}</option>)}</select>
    </label>
  );
  return (
    <>
      {puestos.length > 0 && (
        <div className="al-chips">
          {puestos.map((p) => <button key={p.k} type="button" onClick={() => ir({ [p.k]: null })} aria-label={`Quitar filtro. ${p.t}`}><span>{p.t}</span><i aria-hidden="true">✕</i></button>)}
          {puestos.length > 1 && <button type="button" className="al-clear" onClick={quitar}>Quitar todos</button>}
        </div>
      )}
      <div className="al-card al-tools">
        <label className="al-field al-search"><span>Buscar</span>
          <input type="search" value={f.q} onChange={(e) => buscar(e.target.value)} placeholder="Nombre o correo" autoComplete="off" spellCheck={false} />
        </label>
        <label className="al-field"><span>Ordenar por</span>
          <select value={orden} onChange={(e) => ir({ orden: e.target.value })}>{ORDENES.map((o) => <option key={o.id} value={o.id}>{o.texto}</option>)}</select>
        </label>
        <button type="button" className="al-btn al-soft al-morebtn" aria-expanded={mas} aria-controls="al-filtros" onClick={() => setMas(!mas)}>{mas ? "Esconder filtros" : `Más filtros${puestos.length ? ` (${puestos.length})` : ""}`}</button>
        <div id="al-filtros" className={mas ? "al-filters al-open" : "al-filters"}>
          {elegir("cada", "Cada cuánto paga", f.cada, Object.entries(CADAS).map(([id, texto]) => ({ id, texto })))}
          {elegir("plan", "Plan", f.plan, planes.map((p) => ({ id: p, texto: p })))}
          {elegir("fuente", "Dónde paga", f.fuente, Object.entries(FUENTES).map(([id, texto]) => ({ id, texto })))}
          {FILTROS.map((x) => elegir(x.id, x.nombre, f.mas[x.id], x.opciones))}
          {elegir("origen", "Por dónde llegó", f.origen, origenes)}
        </div>
        <div className="al-quick" role="group" aria-label="Listas ya preparadas">
          <span>Ver directamente</span>
          {ATAJOS.map(([t, x]) => <button key={t} type="button" onClick={() => { buscar(""); ir({ ...VACIO, ...x }); }}>{t}</button>)}
        </div>
      </div>

      <div className="al-groups" role="group" aria-label="Qué alumnos ver">
        {GRUPOS.map((g) => (
          <button key={g.id} type="button" aria-pressed={g.id === grupo} onClick={() => ir({ grupo: g.id })}>
            <span>{g.texto}</span> <b>{todos.filter(g.es).length}</b>
          </button>
        ))}
      </div>

      <div className="al-count">
        <p aria-live="polite"><b>{cuantos(lista.length, "alumno", "alumnos")}</b>{lista.length > 0 && <>. {cuotas && <>Sus planes suman {cuotas}{lista.some((a) => a.estado === "fallo" && a.mensual > 0) && grupo !== "fallo" && ", con los cobros fallidos"}. </>}Han pagado {dinero(suma(lista, (a) => a.total), "usd", true)} en total.</>}</p>
        {lista.length > 0 && <Bajar nombre={`alumnos-${hoy}`} filas={() => filasAlumnos(lista)} />}
      </div>

      {lista.length === 0 ? (
        <Vacio>
          <p>Aquí no hay nadie con eso.</p>
          {todos.length > 0
            ? <button type="button" className="al-btn al-dark" onClick={() => ir({ grupo: "todos" })}>Mirar en todos ({todos.length})</button>
            : <button type="button" className="al-btn al-dark" onClick={quitar}>Quitar búsqueda y filtros</button>}
        </Vacio>
      ) : (
        <>
          <div className="al-heads" aria-hidden="true"><span>Alumno</span><span>Estado</span><span>Plan</span><span>Entró</span><span>{orden === "cobro" ? "Próximo cobro" : orden === "ausente" ? "Última visita" : "Paga desde"}</span><span>Al mes</span><span>Ha pagado</span></div>
          {/* Al cambiar de filtros se empieza otra vez por los primeros */}
          <Lista key={JSON.stringify([f, grupo, orden])} de={lista} className="al-list al-table" cada={(a) => {
            const [d, n] = dato(a, orden);
            const otra = orden === "cobro" ? (conPlan(a) ? a.renueva : null) : orden === "ausente" ? a.visto : a.pagaDesde;
            return (
              <li key={a.id}>
                <button type="button" className="al-row" onClick={() => abrir(a)}>
                  <span className="al-who"><b>{nombreDe(a)}</b><small className="al-wide">{a.emails[0] ?? "Sin correo"}</small></span>
                  <span className="al-state"><Etiqueta estado={a.estado} /></span>
                  <span className="al-plan">{a.plan}{a.fuente && <small>{a.fuente}</small>}</span>
                  <span className="al-num al-slim"><b>{d}</b><small>{n}</small></span>
                  <span className="al-wide">{a.entro ? fecha(a.entro) : "–"}</span>
                  <span className="al-wide">{otra ? fecha(otra) : "–"}</span>
                  <span className="al-wide al-r">{a.cada === "año" && conPlan(a) ? "Anual" : a.mensual > 0 ? dinero(a.mensual) : "–"}</span>
                  <span className="al-wide al-r"><b>{dinero(a.total)}</b></span>
                </button>
              </li>
            );
          }} />
        </>
      )}
    </>
  );
}
