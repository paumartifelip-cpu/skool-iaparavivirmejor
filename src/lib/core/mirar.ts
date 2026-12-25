"use client";

import { usePathname } from "next/navigation";

/*
 * «La escuela por dentro» (/por-dentro): quien aún no es alumno pasea por una muestra de la escuela. Son las pantallas de verdad
 * con datos inventados, colgadas de /mirar y metidas en una ventana. Aquí, lo que necesitan saber las piezas compartidas.
 */
const BASE = /^\/mirar(?=\/|$)/;

/** La dirección como si fuera la escuela de verdad: /mirar/juego → /juego (así el menú marca dónde estás). */
export const useSchoolPath = () => usePathname().replace(BASE, "") || "/inicio";
export const useMirando = () => BASE.test(usePathname());
/** Fuera de un componente: ¿esta ventana es la muestra? */
export const mirando = () => typeof location !== "undefined" && BASE.test(location.pathname);
/** Avisa de que ahí no se puede entrar (lo enseña MirarGuard). */
export const CERRADO = "mirar:cerrado";
