"use client";

import { useState } from "react";
import type { Alumno, Datos } from "@/lib/alumnos/tipos";
import { Bajar, Etiqueta, Lista, Vacio, type Ir } from "./piezas";
import { agrupar, conPlan, cuantos, dinero, fecha, filasAlumnos, filtrar, GRUPOS, mesLargo, nombreDe, ORDENES, ordenar, suma, type Filtros } from "./util";

const FUENTES: Record<string, string> = { Skool: "Skool", Stripe: "Stripe", nunca: "Nunca ha pagado" };
const CADAS: Record<string, string> = { mes: "Cada mes", año: "Cada año", nada: "Sin plan" };

/** El dato de la derecha cambia según el orden elegido (en el móvil no caben todas las columnas). */
function dato(a: Alumno, orden: string): [string, string] {
  if (orden === "mes") return a.mensual > 0 ? [dinero(a.mensual), "al mes"] : ["0\u00a0$", "al mes"];
  if (orden === "primero" || orden === "ultimo") return a.entro ? [fecha(a.entro), "entró"] : ["Sin fecha", "de entrada"];
  if (orden === "cobro") return conPlan(a) && a.renueva ? [fecha(a.renueva), "próximo cobro"] : ["Sin fecha", "de cobro"];
  return a.total > 0 ? [dinero(a.total), "ha pagado"] : ["0\u00a0$", "nunca ha pagado"];
}

export default function Alumnos({ datos, hoy, ir, abrir, grupo, orden, filtros, buscar }: {
  datos: Datos; hoy: string; ir: Ir; abrir: (a: Alumno) => void;
  grupo: string; orden: string; filtros: Filtros; buscar: (q: string) => void;
}) {
  const [mas, setMas] = useState(false);
  const f = filtros;
  const todos = filtrar(datos.alumnos, f);
  const lista = ordenar(todos.filter(GRUPOS.find((g) => g.id === grupo)!.es), orden);
  const planes = [...agrupar(datos.alumnos, (a) => a.plan)].sort((a, b) => b[1].length - a[1].length).map(([p]) => p);
  const puestos = [
    f.plan && { k: "plan", t: `Plan: ${f.plan}` },
    f.fuente && { k: "fuente", t: `Dónde paga: ${FUENTES[f.fuente]}` },
    f.cada && { k: "cada", t: `Cobro: ${CADAS[f.cada]}` },
    f.origen && { k: "origen", t: `Llegó por: ${f.origen}` },
    f.mes && { k: "mes", t: f.mes === "sin" ? "Sin fecha de entrada" : `Entró en ${mesLargo(f.mes).toLowerCase()}` },
  ].filter((x) => !!x);
  const quitar = () => { buscar(""); ir({ grupo }, true); };
  const alMes = suma(lista, (a) => a.mensual);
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
        <button type="button" className="al-btn al-soft al-morebtn" aria-expanded={mas} aria-controls="al-filtros" onClick={() => setMas(!mas)}>{mas ? "Esconder filtros" : "Más filtros"}</button>
        <div id="al-filtros" className={mas ? "al-filters al-open" : "al-filters"}>
          <label className="al-field"><span>Plan</span>
            <select value={f.plan} onChange={(e) => ir({ plan: e.target.value })}><option value="">Todos</option>{planes.map((p) => <option key={p}>{p}</option>)}</select>
          </label>
          <label className="al-field"><span>Dónde paga</span>
            <select value={f.fuente} onChange={(e) => ir({ fuente: e.target.value })}><option value="">Todos</option>{Object.entries(FUENTES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
          </label>
          <label className="al-field"><span>Cada cuánto</span>
            <select value={f.cada} onChange={(e) => ir({ cada: e.target.value })}><option value="">Todos</option>{Object.entries(CADAS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
          </label>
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
        <p aria-live="polite"><b>{cuantos(lista.length, "alumno", "alumnos")}</b>{lista.length > 0 && <>. {alMes > 0 && <>Dan {dinero(alMes, "usd", true)} al mes. </>}Han pagado {dinero(suma(lista, (a) => a.total), "usd", true)} en total.</>}</p>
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
          <div className="al-heads" aria-hidden="true"><span>Alumno</span><span>Estado</span><span>Plan</span><span>Entró</span><span>{orden === "cobro" ? "Próximo cobro" : "Paga desde"}</span><span>Al mes</span><span>Ha pagado</span></div>
          {/* Al cambiar de filtros se empieza otra vez por los primeros */}
          <Lista key={JSON.stringify([f, grupo, orden])} de={lista} className="al-list al-table" cada={(a) => {
            const [d, n] = dato(a, orden);
            const otra = orden === "cobro" ? (conPlan(a) ? a.renueva : null) : a.pagaDesde;
            return (
              <li key={a.id}>
                <button type="button" className="al-row" onClick={() => abrir(a)}>
                  <span className="al-who"><b>{nombreDe(a)}</b><small className="al-wide">{a.emails[0] ?? "Sin correo"}</small></span>
                  <span className="al-state"><Etiqueta estado={a.estado} /></span>
                  <span className="al-plan">{a.plan}{a.fuente && <small>{a.fuente}</small>}</span>
                  <span className="al-num al-slim"><b>{d}</b><small>{n}</small></span>
                  <span className="al-wide">{a.entro ? fecha(a.entro) : "–"}</span>
                  <span className="al-wide">{otra ? fecha(otra) : "–"}</span>
                  <span className="al-wide al-r">{a.mensual > 0 ? dinero(a.mensual) : "–"}</span>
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
