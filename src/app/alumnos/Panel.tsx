"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import type { Alumno, Datos } from "@/lib/alumnos/tipos";
import Alumnos from "./Alumnos";
import Ficha from "./Ficha";
import type { Ir } from "./piezas";
import { conPlan, cuantos, dinero, FILTROS, GRUPOS, mesAMes, ORDENES, proximoUsd, suma } from "./util";
import { Bajas, Cobros, Entradas, Ganar, Planes, porRevisar, Revisar } from "./Vistas";
import "./alumnos.css";

const VISTAS = [
  { id: "alumnos", texto: "Alumnos" },
  { id: "planes", texto: "Planes" },
  { id: "entradas", texto: "Entradas" },
  { id: "ganar", texto: "Cómo gano más" },
  { id: "cobros", texto: "Próximos cobros" },
  { id: "bajas", texto: "Bajas" },
  { id: "revisar", texto: "Revisar" },
];
const MIOS = ["vista", "grupo", "orden", "plan", "fuente", "cada", "origen", "mes", "por", ...FILTROS.map((f) => f.id)];

/** Una cifra del resumen; si lleva a algún sitio, es un botón. */
function Cifra({ nombre, valor, nota, tocar }: { nombre: string; valor: string; nota?: ReactNode; tocar?: () => void }) {
  const dentro = <><span>{nombre}{tocar && <i className="al-go" aria-hidden="true">›</i>}</span><b>{valor}</b>{nota && <small>{nota}</small>}</>;
  return <li>{tocar ? <button type="button" className="al-stat" onClick={tocar}>{dentro}</button> : <div className="al-stat">{dentro}</div>}</li>;
}

function Interior({ datos, hoy }: { datos: Datos; hoy: string }) {
  const url = useSearchParams();
  // Lo que se busca (nombres, correos) no va nunca a la dirección de la página
  const [q, setQ] = useState("");
  const [ficha, setFicha] = useState<Alumno | null>(null);
  const zona = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLElement>(null);
  const l = datos.alumnos;

  const de = (k: string, vale: (v: string) => boolean, si = "") => { const v = url.get(k); return v && vale(v) ? v : si; };
  const vista = de("vista", (v) => VISTAS.some((x) => x.id === v), "alumnos");
  const grupo = de("grupo", (v) => GRUPOS.some((x) => x.id === v), "plan");
  const orden = de("orden", (v) => ORDENES.some((x) => x.id === v), "mas");
  const filtros = {
    q,
    plan: de("plan", (v) => l.some((a) => a.plan === v)),
    fuente: de("fuente", (v) => ["Skool", "Stripe", "nunca"].includes(v)),
    cada: de("cada", (v) => ["mes", "año", "nada"].includes(v)),
    origen: de("origen", (v) => v.length < 80),
    mes: de("mes", (v) => v === "sin" || /^\d{4}-(0[1-9]|1[0-2])$/.test(v)),
    mas: Object.fromEntries(FILTROS.map((f) => [f.id, de(f.id, (v) => f.opciones.some((o) => o.id === v))])),
  };

  const ir: Ir = (cambios, nuevo) => {
    const p = new URLSearchParams(window.location.search);
    if (nuevo) { for (const k of MIOS) p.delete(k); if (cambios.vista) setQ(""); }
    for (const [k, v] of Object.entries(cambios)) if (v) p.set(k, v); else p.delete(k);
    if (p.get("vista") === "alumnos") p.delete("vista");
    if (p.get("grupo") === "plan") p.delete("grupo");
    if (p.get("orden") === "mas") p.delete("orden");
    const s = p.toString();
    window.history.replaceState(null, "", window.location.pathname + (s ? `?${s}` : ""));
    if (cambios.vista) {
      const z = zona.current;
      if (nuevo) z?.focus({ preventScroll: true });
      // Al llegar desde un botón, o si ya se había bajado, se empieza por arriba de la vista
      if (z && (nuevo || z.getBoundingClientRect().top < 0)) z.scrollIntoView({ block: "start" });
    }
  };

  // En el móvil la fila de pestañas se desliza: que la elegida se vea siempre
  useEffect(() => {
    const t = tabs.current, b = t?.querySelector<HTMLElement>("[aria-current]");
    if (t && b) t.scrollTo({ left: b.offsetLeft - (t.clientWidth - b.clientWidth) / 2 });
  }, [vista]);

  const mensuales = mesAMes(l);
  const anuales = l.filter((a) => conPlan(a) && a.cada === "año");
  const fallosMes = l.filter((x) => x.estado === "fallo" && x.cada === "mes").length;
  const deAnuales = suma(anuales, (a) => proximoUsd(a, datos.cambio));
  const fallos = l.filter((a) => a.estado === "fallo").length;
  const unicos = l.filter((a) => a.estado === "unico");
  const alMes = suma(l, (a) => a.mensual);
  const dan = l.filter((a) => a.mensual > 0).length;
  const deFallos = suma(l.filter((a) => a.estado === "fallo" && a.cada === "mes"), (a) => a.mensual);
  const revisar = porRevisar(l).length;
  const ver = (g: string, mas = {}) => ir({ vista: "alumnos", grupo: g, ...mas }, true);
  const comun = { datos, hoy, ir, abrir: setFicha };
  return (
    <main className="al">
      <header className="al-head">
        <h1>Mis alumnos</h1>
      </header>

      <ul className="al-stats" aria-label="Resumen">
        <Cifra nombre="Ganas cada mes" valor={dinero(suma(mensuales, (a) => a.mensual), "usd", true)} nota={<>Solo de los que pagan mes a mes. Los anuales no cuentan aquí.{deFallos > 0 && ` Serían ${dinero(deFallos, "usd", true)} más si se arreglan los cobros fallidos.`}</>} />
        <Cifra nombre="Pagan cada mes" valor={String(mensuales.length)} nota={fallosMes > 0 ? `y ${fallosMes} más con el cobro fallido` : "todos al día"} tocar={() => ver("plan", { cada: "mes" })} />
        <Cifra nombre="Pagan cada año" valor={String(anuales.length)} nota={`${dinero(deAnuales, "usd", true)} al año entre todos`} tocar={() => ver("plan", { cada: "año" })} />
        <Cifra nombre="Contando los anuales" valor={dinero(alMes, "usd", true)} nota={`al mes, con cada pago anual repartido entre 12${deFallos > 0 ? " y los cobros fallidos" : ""}`} />
        <Cifra nombre="Cobros fallidos" valor={String(fallos)} nota={fallos ? "conviene escribirles" : "ninguno"} tocar={fallos ? () => ir({ vista: "revisar" }, true) : undefined} />
        <Cifra nombre="Total cobrado" valor={dinero(suma(l, (a) => a.total), "usd", true)} nota="de todos, desde el principio" />
        <Cifra nombre="Media por alumno" valor={dan ? dinero(alMes / dan, "usd", true) : "0\u00a0$"} nota="al mes, de los que tienen plan" />
        <Cifra nombre="Pagaron una vez" valor={String(unicos.length)} nota={unicos.length ? `${dinero(suma(unicos, (a) => a.total), "usd", true)} entre todos` : undefined} tocar={() => ver("unico")} />
        <Cifra nombre="Gratis" valor={String(l.filter((a) => a.estado === "gratis").length)} nota="nunca han pagado" tocar={() => ver("gratis")} />
      </ul>

      <div className="al-tabs">
        <nav ref={tabs} aria-label="Vistas">
          {VISTAS.map((v) => (
            <button key={v.id} type="button" aria-current={v.id === vista ? "page" : undefined} onClick={() => ir({ vista: v.id })}>
              {v.texto}{v.id === "revisar" && revisar > 0 && <i>{revisar}</i>}
            </button>
          ))}
        </nav>
      </div>

      <div ref={zona} className="al-view" tabIndex={-1} role="region" aria-label={VISTAS.find((v) => v.id === vista)!.texto}>
        {vista === "alumnos" && <Alumnos {...comun} grupo={grupo} orden={orden} filtros={filtros} buscar={setQ} />}
        {vista === "planes" && <Planes {...comun} />}
        {vista === "entradas" && <Entradas {...comun} />}
        {vista === "ganar" && <Ganar {...comun} por={url.get("por") === "total" ? "total" : "mes"} />}
        {vista === "cobros" && <Cobros {...comun} />}
        {vista === "bajas" && <Bajas {...comun} />}
        {vista === "revisar" && <Revisar {...comun} />}
      </div>

      <p className="al-foot">{cuantos(l.length, "persona", "personas")} en total, {l.filter(conPlan).length} con plan. Lo cobrado en otras monedas está pasado a dólares, más o menos.</p>
      {ficha && <Ficha key={ficha.id} a={ficha} hoy={hoy} cerrar={() => setFicha(null)} />}
    </main>
  );
}

export default function Panel(props: { datos: Datos; hoy: string }) {
  return <Suspense><Interior {...props} /></Suspense>;
}
