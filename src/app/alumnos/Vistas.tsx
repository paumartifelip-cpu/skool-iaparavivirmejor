"use client";

import type { ReactNode } from "react";
import type { Alumno } from "@/lib/alumnos/tipos";
import { Bajar, Etiqueta, Lista, Persona, Vacio, type VistaProps } from "./piezas";
import { agrupar, conPlan, cuantos, decimal, diaCercano, diasEntre, dinero, fecha, filasAlumnos, masDias, mesesEntre, mesLargo, ordenar, origenDe, porCiento, proximoUsd, suma, tiempo } from "./util";

const total = (a: Alumno) => a.total;
const mensual = (a: Alumno) => a.mensual;
/** Reparto por situación, siempre en el mismo orden */
const reparto = (l: Alumno[]) => ({
  plan: l.filter(conPlan).length,
  unico: l.filter((a) => a.estado === "unico").length,
  gratis: l.filter((a) => a.estado === "gratis").length,
  baja: l.filter((a) => a.estado === "baja").length,
});
type Reparto = ReturnType<typeof reparto>;
const PARTES: { k: keyof Reparto; t: string; dice: (n: number) => string }[] = [
  { k: "plan", t: "Con plan", dice: (n) => `${n} con plan` },
  { k: "unico", t: "Pagó una vez", dice: (n) => `${n} ${n === 1 ? "pagó" : "pagaron"} una vez` },
  { k: "gratis", t: "Gratis", dice: (n) => `${n} gratis` },
  { k: "baja", t: "Se fue", dice: (n) => `${n} se ${n === 1 ? "fue" : "fueron"}` },
];
const enPalabras = (r: Reparto) => PARTES.filter((p) => r[p.k]).map((p) => p.dice(r[p.k])).join(" · ");

/** Una barra que se puede tocar: nombre, cifra, barra y una frase. */
function Barra({ nombre, cifra, valor, max, nota, tocar }: { nombre: string; cifra: string; valor: number; max: number; nota?: ReactNode; tocar?: () => void }) {
  const dentro = (
    <>
      <span className="al-bar-top"><b>{nombre}</b><b>{cifra}{tocar && <i className="al-go" aria-hidden="true">›</i>}</b></span>
      <span className="al-track" aria-hidden="true"><i style={{ width: `${max > 0 ? Math.max(0, (valor / max) * 100) : 0}%` }} /></span>
      {nota && <small>{nota}</small>}
    </>
  );
  return <li>{tocar ? <button type="button" className="al-bar" onClick={tocar}>{dentro}</button> : <div className="al-bar">{dentro}</div>}</li>;
}

/* ——— Planes ——— */
export function Planes({ datos, hoy, ir }: VistaProps) {
  const todos = [...agrupar(datos.alumnos, (a) => a.plan)]
    .map(([plan, l]) => ({ plan, l, r: reparto(l), mes: suma(l, mensual), total: suma(l, total) }))
    .sort((a, b) => b.mes - a.mes || b.r.plan - a.r.plan || b.total - a.total || b.l.length - a.l.length);
  const max = Math.max(0, ...todos.map((p) => p.mes));
  const fila = (p: (typeof todos)[number]) => (
    <Barra key={p.plan} nombre={p.plan} cifra={p.r.plan ? `${dinero(p.mes, "usd", true)} al mes` : cuantos(p.l.length, "persona", "personas")} valor={p.mes} max={max}
      nota={<>{enPalabras(p.r)}<br />Ha dado {dinero(p.total, "usd", true)} en total</>} tocar={() => ir({ vista: "alumnos", plan: p.plan, grupo: "todos" }, true)} />
  );
  const ahora = todos.filter((p) => p.r.plan);
  const resto = todos.filter((p) => !p.r.plan);
  return (
    <>
      <div className="al-count">
        <p>Toca un plan para ver a su gente.</p>
        <Bajar nombre={`planes-${hoy}`} filas={() => [["Plan", "Con plan", "Pagó una vez", "Gratis", "Se fue", "Al mes (dólares)", "En total (dólares)"], ...todos.map((p) => [p.plan, p.r.plan, p.r.unico, p.r.gratis, p.r.baja, decimal(p.mes), decimal(p.total)])]} />
      </div>
      {ahora.length > 0 && <section className="al-card"><h3>Planes con gente pagando</h3><ul className="al-bars">{ahora.map(fila)}</ul></section>}
      {resto.length > 0 && <section className="al-card al-nobar"><h3>Pagos únicos, gratis y planes sin nadie ahora</h3><ul className="al-bars">{resto.map(fila)}</ul></section>}
      <p className="al-foot">Todo lo que ha pagado una persona se cuenta en el plan que tiene ahora, o en el último que tuvo.</p>
    </>
  );
}

/* ——— Entradas ——— */
export function Entradas({ datos, hoy, ir }: VistaProps) {
  const grupos = agrupar(datos.alumnos, (a) => a.entro?.slice(0, 7) ?? null);
  const claves = [...grupos.keys()].sort();
  const meses = claves.length ? mesesEntre(claves[0], claves[claves.length - 1]).map((m) => ({ m, l: grupos.get(m) ?? [] })) : [];
  const max = Math.max(1, ...meses.map((x) => x.l.length));
  const sin = datos.alumnos.filter((a) => !a.entro);
  const ver = (mes: string) => ir({ vista: "alumnos", mes, grupo: "todos" }, true);
  if (!meses.length && !sin.length) return <Vacio><p>Todavía no hay alumnos.</p></Vacio>;
  return (
    <>
      <div className="al-count">
        <p>Cuántos entraron cada mes y qué son hoy. Toca un mes para verlos.</p>
        <Bajar nombre={`entradas-${hoy}`} filas={() => [["Mes", "Entraron", "Con plan", "Pagó una vez", "Gratis", "Se fue"], ...meses.map(({ m, l }) => { const r = reparto(l); return [m, l.length, r.plan, r.unico, r.gratis, r.baja]; })]} />
      </div>
      <section className="al-card">
        <ul className="al-legend">{PARTES.map((p) => <li key={p.k}><i className={`al-seg al-s-${p.k}`} aria-hidden="true" />{p.t}</li>)}</ul>
        <ul className="al-bars">
          {meses.map(({ m, l }) => {
            const r = reparto(l);
            const dentro = (
              <>
                <span className="al-bar-top"><b>{mesLargo(m)}</b><b>{l.length ? cuantos(l.length, "entró", "entraron") : "Nadie"}{l.length > 0 && <i className="al-go" aria-hidden="true">›</i>}</b></span>
                {l.length > 0 && (
                  <>
                    <span className="al-stack" aria-hidden="true" style={{ width: `${(l.length / max) * 100}%` }}>{PARTES.map((p) => r[p.k] > 0 && <i key={p.k} className={`al-seg al-s-${p.k}`} style={{ flexGrow: r[p.k] }} />)}</span>
                    <small>{enPalabras(r)}</small>
                  </>
                )}
              </>
            );
            return <li key={m}>{l.length ? <button type="button" className="al-bar" onClick={() => ver(m)}>{dentro}</button> : <div className="al-bar al-none">{dentro}</div>}</li>;
          })}
        </ul>
      </section>
      {sin.length > 0 && <button type="button" className="al-card al-link" onClick={() => ver("sin")}><span><b>{cuantos(sin.length, "persona", "personas")} sin fecha de entrada</b><small>{enPalabras(reparto(sin))}</small></span><i className="al-go" aria-hidden="true">›</i></button>}
    </>
  );
}

/* ——— Cómo gano más ——— */
type Rank = { k: string; nombre: string; valor: number; nota: string; tocar?: () => void };
function Ranking({ titulo, de, sufijo, pie }: { titulo: string; de: Rank[]; sufijo: string; pie?: string }) {
  const l = de.filter((x) => x.valor > 0).sort((a, b) => b.valor - a.valor);
  const max = l[0]?.valor ?? 0;
  const todo = l.reduce((n, x) => n + x.valor, 0);
  return (
    <section className="al-card">
      <h3>{titulo}</h3>
      {l.length ? <ul className="al-bars">{l.map((x) => <Barra key={x.k} nombre={x.nombre} cifra={dinero(x.valor, "usd", true)} valor={x.valor} max={max} nota={`${porCiento(x.valor, todo)} de cada 100 $${sufijo}. ${x.nota}`} tocar={x.tocar} />)}</ul> : <p className="al-mute">Todavía no hay dinero que contar.</p>}
      {pie && <p className="al-mute">{pie}</p>}
    </section>
  );
}

export function Ganar({ datos, ir, abrir, por }: VistaProps & { por: "mes" | "total" }) {
  const l = datos.alumnos;
  const alMes = por === "mes";
  const vale = alMes ? mensual : total;
  const sufijo = alMes ? " al mes" : "";
  const grupo = alMes ? "plan" : "todos";
  const orden = alMes ? "mes" : "mas";
  const ver = (k: string, v: string) => () => ir({ vista: "alumnos", [k]: v, grupo, orden }, true);
  const activos = l.filter(conPlan);
  const mira = alMes ? activos : l.filter((a) => a.total > 0);
  const gente = (x: Alumno[]) => `${cuantos(x.length, alMes ? "alumno con plan" : "persona que ha pagado", alMes ? "alumnos con plan" : "personas que han pagado")}, ${dinero(suma(x, vale) / Math.max(1, x.length), "usd", true)} de media`;
  const rank = (de: (a: Alumno) => string | null, k: string): Rank[] => [...agrupar(mira, de)].map(([n, x]) => ({ k: n, nombre: n, valor: suma(x, vale), nota: gente(x), tocar: ver(k, n) }));

  const origenes = [...agrupar(l, origenDe)].map(([nombre, x]) => ({ nombre, n: x.length, plan: x.filter(conPlan).length, mes: suma(x, mensual) }));
  const mejorPlan = rank2(agrupar(activos, (a) => a.plan));
  const mejorOrigen = [...origenes].sort((a, b) => b.mes - a.mes)[0];
  const quedan = origenes.filter((o) => o.n >= 10 && o.plan > 0).sort((a, b) => b.plan / b.n - a.plan / a.n)[0];
  const anual = activos.filter((a) => a.cada === "año");
  const cadaMes = activos.filter((a) => a.cada === "mes");
  const todoMes = suma(l, mensual);
  const diez = ordenar(l.filter((a) => a.total > 0), "mas").slice(0, 10);
  const media = (x: Alumno[]) => dinero(suma(x, mensual) / x.length, "usd", true);

  const cobro: Rank[] = [
    { k: "mes", nombre: "Cada mes", x: mira.filter((a) => a.cada === "mes"), f: "mes" },
    { k: "año", nombre: "Cada año", x: mira.filter((a) => a.cada === "año"), f: "año" },
    { k: "nada", nombre: "Sin plan (pagaron una vez o se fueron)", x: mira.filter((a) => !a.cada), f: "nada" },
  ].map(({ k, nombre, x, f }) => ({ k, nombre, valor: suma(x, vale), nota: gente(x), tocar: ver("cada", f) }));
  const sitio: Rank[] = (["Skool", "Stripe"] as const).map((s) => {
    const de = s === "Skool" ? (a: Alumno) => a.totalSkool : (a: Alumno) => a.totalStripe;
    if (alMes) { const x = activos.filter((a) => a.fuente === s); return { k: s, nombre: s, valor: suma(x, mensual), nota: gente(x), tocar: ver("fuente", s) }; }
    const x = l.filter((a) => de(a) > 0);
    // Alguien puede haber pagado en los dos sitios: aquí no hay un filtro que cuadre, así que no se toca
    return { k: s, nombre: s, valor: suma(x, de), nota: `${cuantos(x.length, "persona ha", "personas han")} pagado aquí` };
  });
  const fuera = [...datos.fuera].sort((a, b) => b.usd - a.usd);
  return (
    <>
      {todoMes > 0 && (
        <section className="al-card al-words">
          <h3>En pocas palabras</h3>
          <ul>
            {mejorPlan && <li>El plan que más te da es <b>{mejorPlan.nombre}</b>: {dinero(mejorPlan.valor, "usd", true)} al mes, {porCiento(mejorPlan.valor, todoMes)} de cada 100 $.</li>}
            {mejorOrigen?.mes > 0 && <li>{mejorOrigen.nombre === "No se sabe" ? <>De la mayor parte del dinero <b>no se sabe</b> por dónde llegó la gente</> : <>Lo que más dinero trae es <b>{mejorOrigen.nombre}</b></>}: {dinero(mejorOrigen.mes, "usd", true)} al mes.</li>}
            {quedan && quedan.nombre !== "No se sabe" && <li>Quien llega por <b>{quedan.nombre}</b> es quien más se queda pagando: {porCiento(quedan.plan, quedan.n)} de cada 100 tienen plan.</li>}
            {anual.length > 0 && cadaMes.length > 0 && <li>Al año {anual.length === 1 ? "paga 1 alumno" : `pagan ${anual.length} alumnos`} y {anual.length === 1 ? "te da" : "cada uno te da"} <b>{media(anual)} al mes</b>. Los que pagan cada mes te dan <b>{media(cadaMes)}</b>.</li>}
          </ul>
        </section>
      )}
      <div className="al-switch" role="group" aria-label="Qué dinero contar">
        <button type="button" aria-pressed={alMes} onClick={() => ir({ por: null })}>Lo que dan al mes</button>
        <button type="button" aria-pressed={!alMes} onClick={() => ir({ por: "total" })}>Lo que han pagado en total</button>
      </div>
      <div className="al-two">
        <Ranking titulo="Por plan" de={rank((a) => a.plan, "plan")} sufijo={sufijo} />
        <Ranking titulo="Por dónde llegaron" de={rank(origenDe, "origen")} sufijo={sufijo} />
        <Ranking titulo="Skool o Stripe" de={sitio} sufijo={sufijo} />
        <Ranking titulo="Cada mes o cada año" de={cobro} sufijo={sufijo} pie={alMes ? "El pago del año se reparte entre 12." : undefined} />
      </div>
      {diez.length > 0 && (
        <section className="al-card al-flush">
          <h3>Los 10 que más han pagado</h3>
          <ol className="al-list al-rank">{diez.map((a) => <Persona key={a.id} a={a} abrir={abrir} debajo={<><Etiqueta estado={a.estado} /> <span>{a.plan}</span></>} dato={dinero(a.total)} />)}</ol>
        </section>
      )}
      {fuera.length > 0 && (
        <details className="al-card al-more-info">
          <summary>Otras ventas que no he contado</summary>
          <p>Son ventas de Stripe que no son de la escuela. No están en ninguna cifra de esta página.</p>
          <ul className="al-pays">
            {fuera.map((x) => <li key={x.producto}><span>{x.producto}<small>{cuantos(x.ventas, "venta", "ventas")}</small></span><b>{dinero(x.usd, "usd", true)}</b></li>)}
            <li><span><b>Suma</b></span><b>{dinero(fuera.reduce((n, x) => n + x.usd, 0), "usd", true)}</b></li>
          </ul>
        </details>
      )}
    </>
  );
}
function rank2(m: Map<string, Alumno[]>) {
  return [...m].map(([nombre, x]) => ({ nombre, valor: suma(x, mensual) })).sort((a, b) => b.valor - a.valor)[0];
}

/* ——— Próximos cobros ——— */
export function Cobros({ datos, hoy, abrir }: VistaProps) {
  const usd = (a: Alumno) => proximoUsd(a, datos.cambio);
  const activos = datos.alumnos.filter(conPlan);
  const con = ordenar(activos.filter((a) => a.renueva), "cobro");
  const sin = activos.filter((a) => !a.renueva);
  const fin = masDias(hoy, 30);
  const pasados = con.filter((a) => a.renueva! < hoy);
  const cerca = con.filter((a) => a.renueva! >= hoy && a.renueva! <= fin);
  const lejos = con.filter((a) => a.renueva! > fin);
  const fila = (a: Alumno, cuando = false) => (
    <Persona key={a.id} a={a} abrir={abrir} dato={a.precio === null ? dinero(usd(a)) : dinero(a.precio, a.moneda)}
      debajo={<>{a.estado === "fallo" && <Etiqueta estado="fallo" />} <span>{cuando && `${fecha(a.renueva)} · `}{a.cada === "año" ? "Cada año" : "Cada mes"}{a.fuente && ` · ${a.fuente}`}</span></>} />
  );
  if (!activos.length) return <Vacio><p>No hay ningún cobro a la vista.</p></Vacio>;
  return (
    <>
      <div className="al-card al-big">
        <span>En los próximos 30 días</span>
        <b>{dinero(suma(cerca, usd), "usd", true)}</b>
        <span>{cuantos(cerca.length, "cobro", "cobros")}, si no falla ninguno. De cada alumno solo se cuenta el siguiente.</span>
      </div>
      <div className="al-count"><p>Los cobros, día a día.</p>{con.length > 0 && <Bajar nombre={`proximos-cobros-${hoy}`} filas={() => filasAlumnos(con)} />}</div>
      {pasados.length > 0 && <section className="al-card al-flush"><h3 className="al-day"><span>La fecha ya pasó</span><b>{dinero(suma(pasados, usd), "usd", true)}</b></h3><ul className="al-list">{pasados.map((a) => fila(a, true))}</ul></section>}
      {[...agrupar(cerca, (a) => a.renueva!)].map(([d, l]) => (
        <section key={d} className="al-card al-flush">
          <h3 className="al-day"><span>{diaCercano(d, hoy)} <small>{fecha(d)}</small></span><b>{dinero(suma(l, usd))}</b></h3>
          <ul className="al-list">{l.map((a) => fila(a))}</ul>
        </section>
      ))}
      {!cerca.length && <Vacio><p>No hay cobros en los próximos 30 días.</p></Vacio>}
      {lejos.length > 0 && (
        <>
          <h2 className="al-h2">Más adelante</h2>
          {[...agrupar(lejos, (a) => a.renueva!.slice(0, 7))].map(([m, l]) => (
            <details key={m} className="al-card al-flush al-month">
              <summary><span>{mesLargo(m)}<small>{cuantos(l.length, "cobro", "cobros")}</small></span><b>{dinero(suma(l, usd), "usd", true)}</b></summary>
              <ul className="al-list">{l.map((a) => fila(a, true))}</ul>
            </details>
          ))}
        </>
      )}
      {sin.length > 0 && (
        <details className="al-card al-flush al-month">
          <summary><span>No se sabe cuándo<small>{cuantos(sin.length, "alumno", "alumnos")} con plan y sin fecha de cobro</small></span></summary>
          <ul className="al-list">{sin.map((a) => fila(a))}</ul>
        </details>
      )}
    </>
  );
}

/* ——— Bajas ——— */
export function Bajas({ datos, hoy, abrir }: VistaProps) {
  const l = datos.alumnos.filter((a) => a.estado === "baja").sort((a, b) => (b.baja ?? "").localeCompare(a.baja ?? "") || b.total - a.total);
  const pagaron = l.filter((a) => a.total > 0);
  const conTiempo = pagaron.filter((a) => a.pagaDesde && a.baja && a.baja >= a.pagaDesde);
  const dias = conTiempo.length ? Math.round(conTiempo.reduce((n, a) => n + diasEntre(a.pagaDesde!, a.baja!), 0) / conTiempo.length) : 0;
  if (!l.length) return <Vacio><p>No se ha ido nadie.</p></Vacio>;
  return (
    <>
      <div className="al-card al-words"><h3>{cuantos(l.length, "persona se fue", "personas se fueron")}</h3>
        <ul>
          <li><b>{pagaron.length}</b> {pagaron.length === 1 ? "había" : "habían"} pagado. Dejaron <b>{dinero(suma(l, total), "usd", true)}</b>.</li>
          {conTiempo.length > 0 && <li>Se quedaron de media <b>{tiempo(hoy, masDias(hoy, dias))}</b> desde su primer pago.</li>}
          {l.length > pagaron.length && <li><b>{l.length - pagaron.length}</b> nunca {l.length - pagaron.length === 1 ? "pagó" : "pagaron"}.</li>}
        </ul>
      </div>
      <div className="al-count"><p>Los últimos en irse, primero.</p><Bajar nombre={`bajas-${hoy}`} filas={() => filasAlumnos(l)} /></div>
      <Lista de={l} cada={(a) => (
        <Persona key={a.id} a={a} abrir={abrir} dato={dinero(a.total)} nota="dejó"
          debajo={<><span>{a.baja ? `Se fue el ${fecha(a.baja)}` : "No se sabe cuándo se fue"}</span><span>{a.total <= 0 ? "Nunca pagó" : a.pagaDesde && a.baja && a.baja >= a.pagaDesde ? `Pagó durante ${tiempo(a.pagaDesde, a.baja)}` : "No se sabe cuánto tiempo pagó"} · {a.plan}</span></>} />
      )} />
    </>
  );
}

/* ——— Revisar ——— */
export const porRevisar = (l: Alumno[]) => l.filter((a) => a.estado === "fallo" || a.aviso);
export function Revisar({ datos, hoy, abrir }: VistaProps) {
  const fallos = ordenar(datos.alumnos.filter((a) => a.estado === "fallo"), "mes");
  const avisos = datos.alumnos.filter((a) => a.aviso && a.estado !== "fallo").sort((a, b) => a.aviso!.localeCompare(b.aviso!, "es") || b.total - a.total);
  if (!fallos.length && !avisos.length) return <Vacio><p>Todo en orden. No hay nada que revisar.</p></Vacio>;
  return (
    <>
      <div className="al-count"><p>Gente a la que conviene echar un ojo.</p><Bajar nombre={`revisar-${hoy}`} filas={() => filasAlumnos([...fallos, ...avisos])} /></div>
      {fallos.length > 0 && (
        <section className="al-sec"><h2 className="al-h2">No se les ha podido cobrar ({fallos.length})</h2>
          <Lista de={fallos} cada={(a) => <Persona key={a.id} a={a} abrir={abrir} dato={a.precio === null ? undefined : dinero(a.precio, a.moneda)} nota={a.cada === "año" ? "al año" : "al mes"} debajo={<><Etiqueta estado="fallo" /> {a.fuente && <span>{a.fuente}</span>}{a.aviso && <span className="al-line">{a.aviso}</span>}</>} />} />
        </section>
      )}
      {avisos.length > 0 && (
        <section className="al-sec"><h2 className="al-h2">Algo no cuadra ({avisos.length})</h2>
          <Lista de={avisos} cada={(a) => <Persona key={a.id} a={a} abrir={abrir} debajo={<><span className="al-line">{a.aviso}</span><Etiqueta estado={a.estado} /></>} dato={dinero(a.total)} nota="ha pagado" />} />
        </section>
      )}
    </>
  );
}
