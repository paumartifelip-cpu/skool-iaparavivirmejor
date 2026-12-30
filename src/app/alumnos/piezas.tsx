"use client";

import { useState, type ReactNode } from "react";
import type { Alumno, Datos, Estado } from "@/lib/alumnos/tipos";
import { descargar, ESTADO, nombreDe } from "./util";

/** Cambia la vista o los filtros. Con `nuevo`, se quitan antes los filtros que hubiera. */
export type Ir = (cambios: Record<string, string | null>, nuevo?: boolean) => void;
export type VistaProps = { datos: Datos; hoy: string; ir: Ir; abrir: (a: Alumno) => void };

export function Etiqueta({ estado }: { estado: Estado }) {
  const e = ESTADO[estado];
  return <span className={`al-tag al-${estado}`}><i aria-hidden="true">{e.signo}</i>{e.texto}</span>;
}

export function Bajar({ nombre, filas }: { nombre: string; filas: () => (string | number | null)[][] }) {
  return <button type="button" className="al-btn" onClick={() => descargar(nombre, filas())}><span aria-hidden="true">↓</span> Descargar lista</button>;
}

/** Una persona en una lista: al tocarla se abre su ficha. */
export function Persona({ a, abrir, debajo, dato, nota }: { a: Alumno; abrir: (a: Alumno) => void; debajo: ReactNode; dato?: ReactNode; nota?: ReactNode }) {
  return (
    <li>
      <button type="button" className="al-row" onClick={() => abrir(a)}>
        <span className="al-who"><b>{nombreDe(a)}</b><span className="al-sub">{debajo}</span></span>
        {dato && <span className="al-num"><b>{dato}</b>{nota && <small>{nota}</small>}</span>}
        <span className="al-go" aria-hidden="true">›</span>
      </button>
    </li>
  );
}

/** Enseña los primeros y un botón para seguir (con muchos alumnos la página iría lenta). */
export function Lista<T>({ de, cada, className = "al-list" }: { de: T[]; cada: (x: T) => ReactNode; className?: string }) {
  const [n, setN] = useState(50);
  return (
    <>
      <ul className={className}>{de.slice(0, n).map(cada)}</ul>
      {de.length > n && <button type="button" className="al-btn al-more" onClick={() => setN(n + 100)}>Ver más (quedan {de.length - n})</button>}
    </>
  );
}

export const Vacio = ({ children }: { children: ReactNode }) => <div className="al-card al-empty">{children}</div>;
