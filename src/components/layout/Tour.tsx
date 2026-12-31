"use client";

import { usePathname, useRouter } from "next/navigation";
import { QUIZ_PASS } from "@/lib/rewards/earn-rules";
import { useEffect, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import TourNext, { type Variant } from "@/components/layout/TourNext";
import { GAME_TABS, ICONS, isActive, MOBILE_MAIN, TABS } from "@/components/layout/NavTabs";
import { saveTourStep } from "@/lib/community/tour-actions";
import { haptic, rain, sounds } from "@/lib/core/fx";
import type { TourMap, TourShelf } from "@/lib/courses/tour-map";
import { useMobile } from "@/lib/core/use-mobile";
import Bola, { type BolaName } from "@/components/ui/Bola";
import { EmojiIcon } from "@/components/ui/EmojiText";
import { phaseOf } from "@/lib/courses/phases";

/**
 * Recorrido por la escuela para quien acaba de entrar.
 * Paso 0: bienvenida. Pasos 1…n: se ilumina una pestaña, el alumno la toca él mismo y una tarjeta le explica,
 * muy fácil, qué es y qué puede hacer allí. Último paso: a su primera lección (primero se aprende, luego se juega).
 * Se guarda en la cuenta: si cierra o cambia de móvil, sigue donde lo dejó.
 */

type Info = {
  emoji: string;
  title: string;
  like: string;
  items: ReactNode[];
  tip?: ReactNode;
  /** Páginas especiales de Cursos: cómo está montada la escuela y el camino en orden. */
  kind?: "map" | "route" | "shelf";
  /** En las páginas «shelf»: el apartado de Cursos que se ilumina. */
  shelf?: TourShelf;
  label?: string;
  /** Lo que se ilumina en la página (la página baja hasta ahí y el alumno lo toca para seguir). */
  spot?: string;
  /** La pantalla donde está (si el alumno no está ahí, se ilumina su botón para que lo toque él). */
  path?: string;
};

/** Qué aprendes en cada curso de El camino (por su número), dicho fácil. */
const ROUTE: Record<number, [string, string]> = {
  0: ["👉", "Cómo funciona la escuela. Vídeos cortos para empezar con buen pie."],
  1: ["🌅", "Piensa qué quieres en tu vida y para qué te sirve la IA."],
  2: ["🚀", "Muéstrate al mundo: tu perfil, tus redes, tu primera publicación."],
  3: ["🗣️", "Aprende a hablar con la IA (ChatGPT y compañía) para que te entienda bien."],
  4: ["🧪", "Crea con IA: imágenes, vídeos, música, webs, apps y automatizaciones."],
  5: ["💰", "Convierte lo que sabes en dinero y cuida tus ahorros."],
};

/** Qué es cada apartado de la escuela, dicho fácil. Un apartado nuevo sale igual, con sus cursos. */
const SHELVES: Record<string, [string, string]> = {
  Bienvenida: ["👋", "Cómo funciona la escuela. Vídeos cortos: empiezas por aquí."],
  "El camino": ["🧭", "El paso a paso principal. Se hace en orden, del 1 al 5."],
  "Lunes de Skool": ["📺", "Las clases en directo de cada lunes con Pau. Todas quedan grabadas."],
  "IA básica": ["🌱", "Lo básico desde cero: qué es la IA, un prompt, un agente… Para que lo entienda hasta tu abuela."],
  ChatGPT: ["💬", "ChatGPT, la IA más conocida, a fondo."],
  Gemini: ["✨", "La IA de Google y todas sus herramientas."],
  Claude: ["🧡", "Claude, la IA que mejor escribe y piensa contigo."],
  "IA avanzada": ["🧠", "Un paso más, para sacarle todo el jugo."],
  "Monetización": ["💰", "Ganar dinero con lo que sabes y cuidarlo."],
  Audiovisual: ["🎬", "Vídeos, contenido para redes y tu avatar con IA."],
  "Redes sociales": ["📣", "Haz crecer tu YouTube y tu Instagram, publica en automático y mide lo que consigues."],
  Ventas: ["🤝", "Vender mejor, sin vergüenza y sin agobiar."],
  "Diseño": ["🎨", "Que todo lo que haces se vea bonito."],
  Automatizaciones: ["⚙️", "Que la máquina trabaje por ti mientras descansas."],
  Biblioteca: ["📖", "De todo un poco: salud, impuestos, viajes, historias…"],
  Apps: ["📱", "Las herramientas y apps de Pau, con su guía."],
};

/** El icono de cada pestaña, para las paradas del recorrido que no tienen uno propio. */
const TAB_BOLA: Record<string, BolaName | undefined> = {
  "/inicio": "inicio",
  "/classroom": "cursos",
  "/community": "comunidad",
  "/juego": "juego",
  "/album": "album",
  "/calendar": "calendario",
  "/members": "miembros",
  "/map": "miembros",
};

function info(href: string, study: boolean): Info[] {
  switch (href) {
    case "/inicio":
      return [
        {
          emoji: "🏠",
          title: "Inicio",
          like: "Es tu portada: lo primero que ves al entrar. A cada uno le sale lo suyo.",
          items: [],
        },
        {
          emoji: "▶️",
          title: "Lo que te toca ahora",
          like: "Si dejas un curso a medias, aquí lo sigues justo donde lo dejaste. Solo tienes que pulsar el botón.",
          spot: '[data-tour-spot="inicio-ahora"]',
          items: [],
        },
        {
          emoji: "✨",
          title: "Para ti, hoy",
          like: study ? "Lo que más te interesa hoy: la próxima clase, una novedad de Pau, tu avance…" : "Lo que más te interesa hoy: un premio por recoger, un país que atacar, tu racha, la próxima clase…",
          spot: '[data-tour-spot="inicio-senales"]',
          items: [],
        },
        {
          emoji: "📚",
          title: "Tus cursos",
          like: "Los que tienes a medias y el que viene después. Así nunca te pierdes.",
          spot: '[data-tour-spot="inicio-cursos"]',
          items: [],
        },
      ];
    case "/community":
      return [
        {
          emoji: "💬",
          title: "Comunidad",
          like: "Es la plaza del pueblo: aquí hablamos todos.",
          items: [
            "Pau cuenta aquí las novedades de la IA y los avisos importantes.",
            "Si te atascas, pregunta: te responden Pau y los compañeros.",
            "Comparte lo que vas consiguiendo: a todos nos anima.",
          ],
          tip: (
            <>
              El botón <b>«+1 Paúnto»</b> es como un aplauso. Pruébalo: dale uno
              al post de bienvenida de Pau.
            </>
          ),
        },
      ];
    case "/classroom":
      return [
        {
          emoji: "📚",
          title: "Cursos",
          like: "Es la biblioteca: aquí está todo lo que vas a aprender.",
          items: [
            <>
              Cada curso es como una <b>serie de televisión</b>: tiene{" "}
              <b>bloques</b> (como temporadas) y <b>lecciones</b> (como
              capítulos).
            </>,
            "En cada lección ves un vídeo corto o lees un texto.",
            <>
              Al acabar, haz el <b>test de 10 preguntas</b> de debajo: si
              aciertas {Math.round(QUIZ_PASS * 10)}, la lección queda completada,
              tu barra avanza{study ? "" : " y ganas monedas"}. Termina todas las
              de un curso y te llevas su <b>personaje</b>.
            </>,
            <>
              Arriba puedes elegir cómo verlo: <b>Ilustrada</b>, <b>Cine</b> o{" "}
              <b>Plan de estudios</b> (una lista).
            </>,
          ],
        },
        {
          emoji: "🗺️",
          title: "Cómo está montada la escuela",
          like: "Los cursos van por apartados, de lo más básico a lo más avanzado:",
          items: [],
          kind: "map",
        },
        {
          emoji: "🧭",
          title: "Tu camino, en orden",
          like: "No tienes que verlo todo de golpe. Empieza por El camino, en este orden y a tu ritmo:",
          items: [],
          kind: "route",
          tip: (
            <>
              Cuando acabes, sigue por los demás apartados: los que más te
              interesen.
            </>
          ),
        },
      ];
    case "/album":
      return [
        {
          emoji: "🃏",
          title: "Álbum",
          like: "Es tu colección de cromos, como los de fútbol.",
          items: [
            "Cada curso que acabas te da su cromo.",
            "Cada cromo te da monedas todos los días, aunque no entres.",
            "Para conseguirlo, completa todas las lecciones del curso: las que tienen test, aprobándolo.",
          ],
          tip: "Las monedas se recogen aquí, en el álbum, y sirven para el juego.",
        },
      ];
    case "/juego":
      return [
        {
          emoji: "🎮",
          title: "Las partes del juego",
          like: "El juego es el recreo: el premio por aprender. Tiene estas partes:",
          spot: '[data-tour-spot="juego-menu"]',
          path: "/juego",
          items: [
            <>
              <b>Jugar (el mapa)</b>: el mundo, donde juegas con tu equipo.
            </>,
            <>
              <b>Mis personajes (Mi equipo)</b>: tus cartas. Cada una tiene un poder que
              te ayuda.
            </>,
            <>
              <b>Tienda</b>: con tus monedas abres sobres de personajes.
            </>,
          ],
        },
        {
          emoji: "📊",
          title: "Tus datos",
          like: "Aquí ves siempre cómo vas:",
          spot: '[data-tour-spot="juego-datos"]',
          path: "/juego",
          items: [
            "El color de tu equipo. Juegas con él toda la temporada.",
            <>
              <Bola name="o-racha" size={18} className="-my-1 mr-1 align-middle" /><b>Racha</b>: los días seguidos que entras y aprendes.
            </>,
            <>
              <Bola name="o-pauntos" size={18} className="-my-1 mr-1 align-middle" /><b>Paúntos</b>: suben con cada lección y cada partida. Con
              ellos subes de nivel.
            </>,
            <>
              <Bola name="o-monedas" size={18} className="-my-1 mr-1 align-middle" /><b>Monedas</b>: para gastar en la tienda.
            </>,
          ],
        },
        {
          emoji: "👣",
          title: "Tu siguiente paso",
          like: "Te dice qué hacer ahora. Cada paso que haces tiene premio y abre algo nuevo del juego.",
          spot: '[data-tour-spot="juego-paso"]',
          path: "/juego",
          items: [],
        },
        {
          emoji: "🌍",
          title: "El mapa del mundo",
          like: "Aquí se juega. Cuatro equipos se reparten los países:",
          spot: '[data-tour-spot="juego-mapa"]',
          path: "/juego",
          items: [
            "Los países grises no son de nadie. Los de color, de cada equipo.",
            <>
              Toca un país, pulsa <b>Atacar</b> y responde preguntas de los
              cursos. Cuanto más aprendes, más aciertas.
            </>,
            "Tienes 3 ataques al día.",
          ],
        },
        {
          emoji: "🏁",
          title: "El marcador",
          like: "Cuántos países tiene cada equipo. Al final de la temporada gana el que tenga más.",
          spot: '[data-tour-spot="juego-marcador"]',
          path: "/juego",
          items: [],
        },
        {
          emoji: "📰",
          title: "Lo último",
          like: "Aquí verás lo que ha pasado: países conquistados, ataques a tu equipo y tus partidas.",
          spot: '[data-tour-spot="juego-ultimo"]',
          path: "/juego",
          items: [],
          tip: "Cuando acabe el recorrido, tócalo para abrirlo.",
        },
        {
          emoji: "🃏",
          title: "Mis personajes: tu equipo",
          like: "Tus personajes te ayudan en el mapa, pero solo los que llevas en tu equipo.",
          spot: '[data-tour-spot="pj-equipo"]',
          path: "/juego/personajes",
          items: [
            "Empiezas con 1 hueco y se abren hasta 5 a medida que avanzas.",
            <>
              Para poner uno, toca el <b>+</b> de un hueco y elígelo. También
              puedes arrastrarlo hasta el hueco.
            </>,
            "Cada uno tiene una habilidad: te ayuda a responder, a atacar, a defender tus países o a ganar más monedas.",
          ],
        },
        {
          emoji: "🗂️",
          title: "Mis personajes: tu colección",
          like: "Todos los personajes del juego. Los que tienes, en color; los que te faltan, en gris.",
          spot: '[data-tour-spot="pj-coleccion"]',
          path: "/juego/personajes",
          items: [
            "Toca uno para ver qué hace y ponerlo en tu equipo.",
            "Los consigues abriendo sobres: Normal, Plata u Oro.",
          ],
          tip: "Al principio está cerrado: se abre solo, siguiendo tus Primeros pasos.",
        },
        {
          emoji: "🛒",
          title: "Tienda: sobres y ventajas",
          like: "Aquí gastas tus monedas (nunca dinero real).",
          spot: "#sobres",
          path: "/juego/tienda",
          items: [
            "Sobres: cada uno trae un personaje. Con suerte, un Oro.",
            "Ataques extra, para jugar más ese día.",
            "Protectores, para que no te quiten tus países.",
          ],
        },
        {
          emoji: "🃏",
          title: "Tienda: personajes",
          like: "Si quieres uno en concreto, aquí lo compras directamente.",
          spot: "#sobres ~ section",
          path: "/juego/tienda",
          items: ["Hay Normales, de Plata y de Oro: los de Oro son los más fuertes y los más caros."],
          tip: (
            <>
              Se abre al ganar tu primer ataque. <b>Primero aprende, luego juega</b>: el
              juego te lo irá enseñando paso a paso.
            </>
          ),
        },
      ];
    case "/juego/objetivos":
      return [
        {
          emoji: "🎯",
          title: "Objetivos",
          like: "Es tu lista de tareas con premio. Este menú te lleva a cada parte.",
          spot: '[data-tour-spot="obj-menu"]',
          items: [],
        },
        {
          emoji: "▶️",
          title: "Siguiente jugada",
          like: "¿No sabes qué hacer? Mira aquí: siempre te dice lo siguiente.",
          spot: '[data-tour-spot="obj-siguiente"]',
          items: [],
        },
        ...(
          [
            ["01", "🧭", "Primeros pasos", "Lo que te toca hacer ahora, uno detrás de otro. Cada uno abre algo nuevo del juego."],
            ["02", "🎯", "Misiones de hoy", "Tareas pequeñas cada día. Si las haces todas, se abre un cofre sorpresa."],
            ["03", "🎁", "Cofre gratis", "Un regalo cada pocas horas: monedas, un ataque extra o un sobre."],
            ["04", "🥚", "Racha y huevo", "Entra y aprende un poco cada día. Con la racha cuidas un huevo sorpresa: cuanto más aguantas, mejor premio."],
            ["05", "🏅", "Logros", "Medallas por aprender, coleccionar, mantener la racha y ayudar en la comunidad."],
            ["06", "🛂", "Pasaporte", "Tu nivel en la escuela. Sube con los Paúntos de cada lección y partida."],
            ["07", "🧩", "Puzles", "Cambia tus cartas repetidas por monedas o sobres."],
            ["08", "🏆", "Temporada", "Cada temporada gana el equipo con más países. Hay premios para todo el equipo."],
          ] as const
        ).map(([n, emoji, title, like]) => ({
          emoji,
          title,
          like,
          spot: `[data-tour-spot="obj-${n}"]`,
          items: [],
        })),
      ];
    case "/calendar":
      return [
        {
          emoji: "📅",
          title: "Calendario",
          like: "Es la agenda de la escuela.",
          items: [
            "Aquí ves las clases en directo con Pau, como la de cada lunes.",
            "Las horas ya salen en tu hora, estés donde estés.",
            "Si no puedes ir, la clase queda grabada en Cursos.",
          ],
          tip: "Mira cuándo es la próxima clase y apúntatela.",
        },
      ];
    case "/members":
      return [
        {
          emoji: "👥",
          title: "Miembros",
          like: "Son tus compañeros de clase.",
          items: [
            "Ves quién está en la escuela y quién está conectado ahora.",
            "En «Mapa» ves de dónde es cada uno.",
            "Pulsa en alguien para ver su perfil.",
          ],
          tip: (
            <>
              Pon tu foto y tu ciudad en <b>Mi perfil</b> (toca el círculo de
              arriba a la derecha) para que te conozcan.
            </>
          ),
        },
      ];
  }
  return [];
}

/** Lo que de verdad se ve: en el móvil hay partes del ordenador en la página, pero escondidas. */
const seen = (selector: string): HTMLElement | undefined => {
  // «a || b»: si no se ve a, b (la pestaña; si no está en la barra, tu foto, que lleva a /yo)
  const [first, ...rest] = selector.split(" || ");
  const el = Array.from(document.querySelectorAll<HTMLElement>(first)).find((e) => {
    const b = e.getBoundingClientRect();
    return b.width > 0 && b.height > 0;
  });
  return el ?? (rest.length ? seen(rest.join(" || ")) : undefined);
};

/** Dónde está en la pantalla lo que se ilumina (la pestaña del móvil o la del ordenador, la que se vea; o un apartado). */
function useRect(selector: string | null) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!selector) return;
    let id = 0;
    const tick = () => {
      const el = seen(selector);
      const b = el?.getBoundingClientRect() ?? null;
      setRect((prev) =>
        prev &&
        b &&
        prev.x === b.x &&
        prev.y === b.y &&
        prev.width === b.width &&
        prev.height === b.height
          ? prev
          : b,
      );
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, [selector]);
  return selector ? rect : null;
}

/**
 * En el móvil, solo lo esencial de cada pestaña: entero eran más de 50 toques. Sigue pasando por todas,
 * también por Mis personajes y la Tienda. En el ordenador sale completo.
 */
const PHONE_SPOTS = new Set(
  ["inicio-ahora", "juego-menu", "juego-mapa", "pj-equipo", "obj-siguiente"].map((x) => `[data-tour-spot="${x}"]`).concat("#sobres", '[data-tour-shelf="Bienvenida"]', '[data-tour-shelf="El camino"]'),
);

/** El botón que abre cada pantalla del juego, con el nombre que se lee en él. */
const GAME_PARTS: Record<string, string> = { "/juego": "Jugar", "/juego/personajes": "Mis personajes", "/juego/tienda": "Tienda" };

const primary =
  "ps-sel rounded-full bg-white px-6 py-3 text-[16px] font-semibold text-[#0a0d1c] hover:bg-[rgb(229,229,234)]";
const card =
  "tour-in rounded-[28px] bg-[#0b1020]/[.97] text-white shadow-[0_30px_80px_-20px_rgba(0,0,0,.8)] ring-1 ring-white/10 backdrop-blur-xl";

/**
 * Recorrido nuevo (Pau, 17-12-2026, propuesta A): luz sobre la pantalla real y una tarjeta corta, en 5 pasos.
 * «?recorrido=b|c» enseña las otras propuestas y «?recorrido=0» el de antes (se queda en la cookie «recorrido»).
 */
const readVariant = (): string => {
  const q = new URLSearchParams(location.search).get("recorrido");
  if (q !== null) document.cookie = `recorrido=${q}; path=/; max-age=31536000`;
  const v = q ?? document.cookie.match(/(?:^|; )recorrido=([^;]*)/)?.[1] ?? "";
  return v === "0" ? "" : v === "b" || v === "c" ? v : "a";
};
const noSub = () => () => {};

export default function Tour(props: { start: number; name: string; studyMode: boolean; map: TourMap }) {
  const v = useSyncExternalStore(noSub, readVariant, () => "a");
  return v ? <TourNext variant={v as Variant} {...props} /> : <TourOld {...props} />;
}

function TourOld({
  start,
  name,
  studyMode,
  map,
}: {
  start: number;
  name: string;
  studyMode: boolean;
  map: TourMap;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const phone = useMobile();
  const tabs = studyMode ? TABS.filter((t) => !GAME_TABS.has(t.href)) : TABS;
  const n = tabs.length;
  const [step, setStepState] = useState(Math.min(Math.max(0, start), n + 1));
  // En qué parte de la pestaña está: su sitio en la lista COMPLETA (allPages), que no cambia.
  // Si se contara en la lista sin las partes que faltan, el número bailaría al pasar de una pantalla a otra.
  const [at, setAt] = useState(0);
  // Partes que no están en su pantalla (por ejemplo, sin «siguiente paso» porque ya los has hecho todos): no se enseñan
  const [missing, setMissing] = useState<string[]>([]);
  const [, startSave] = useTransition();
  const [closed, setClosed] = useState(false);

  function setStep(s: number) {
    setStepState(s);
    setAt(0);
    setMissing([]);
    startSave(() => saveTourStep(s).catch(() => {}));
  }

  const tab = step >= 1 && step <= n ? tabs[step - 1] : null;
  const here = tab ? isActive(tab, pathname) : false;
  const rect = useRect(tab && !here ? `[data-tour="${tab.href}"] || [data-tour-more]` : null);
  // En el móvil, tu inicial está arriba y la cabecera no se queda fija: se sube para que se vea
  const toMenu = !!tab && !here && phone && !studyMode && !MOBILE_MAIN.has(tab.href);
  useEffect(() => {
    if (toMenu) window.scrollTo({ top: 0 });
  }, [toMenu]);
  // En Cursos (Aventura) no va todo en una lista: la página baja apartado por apartado y cada uno se ilumina
  const shelves = [...map.main, ...map.extras];
  const everyPage: Info[] = !tab
    ? []
    : tab.href === "/classroom" && !studyMode && shelves.length
      ? [
          ...info(tab.href, studyMode).filter((x) => !x.kind),
          ...shelves.map((sh) => {
            const [emoji, like] = SHELVES[sh.name] ?? ["📚", ""];
            return {
              emoji,
              title: sh.name,
              like,
              items: [],
              kind: "shelf" as const,
              shelf: sh,
              spot: `[data-tour-shelf="${sh.name}"]`,
              label: phaseOf(sh.name).fun.label,
            };
          }),
        ]
      : info(tab.href, studyMode);
  const allPages = phone ? everyPage.filter((x) => !x.spot || PHONE_SPOTS.has(x.spot)) : everyPage;
  const pages = allPages.filter((x) => !x.spot || !missing.includes(x.spot));
  const p = allPages[at];
  const page = pages.indexOf(p);
  const nextAt = allPages.findIndex((x, i) => i > at && pages.includes(x));
  const prevAt = allPages.findLastIndex((x, i) => i < at && pages.includes(x));
  // Se mira qué partes hay en la pantalla abierta. Lo ya sabido de las otras pantallas se conserva.
  const spotKey = allPages
    .filter((x) => x.spot && (!x.path || x.path === pathname))
    .map((x) => x.spot)
    .join("|");
  useEffect(() => {
    if (!here || !spotKey) return;
    const spots = spotKey.split("|");
    let looks = 0;
    const t = setInterval(() => {
      const gone = spots.filter((sel) => !seen(sel));
      // Si no está ninguna, la pantalla aún está cargando: se le da tiempo
      if (gone.length === spots.length && ++looks < 12) return;
      setMissing((prev) => {
        const now = [...prev.filter((sel) => !spots.includes(sel)), ...gone];
        return now.length === prev.length && now.every((sel) => prev.includes(sel)) ? prev : now;
      });
    }, 400);
    return () => clearInterval(t);
  }, [here, spotKey]);
  // Si esta parte está en otra pantalla (Mis personajes, Tienda), primero se ilumina su botón y el alumno lo toca
  const away = !!(here && p?.path && pathname !== p.path);
  const tapRect = useRect(away ? `[data-tour-sub="${p!.path}"]` : null);
  const shelfSel = here && !away && p?.spot ? p.spot : null;
  const shelfRect = useRect(shelfSel);

  // En el móvil la tarjeta tapa media pantalla: hueco de más al final para que la página pueda subir lo iluminado
  useEffect(() => {
    if (!phone || closed) return;
    document.body.style.paddingBottom = "45vh";
    return () => {
      document.body.style.paddingBottom = "";
    };
  }, [phone, closed]);

  // Cada apartado: la página baja sola hasta él (y al empezar Cursos, arriba del todo)
  useEffect(() => {
    if (!here || !tab) return;
    // Al empezar Cursos, o para tocar el botón de otra pantalla del juego (está arriba): arriba del todo
    if ((tab.href === "/classroom" && at === 0) || away) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (!shelfSel) return;
    const el = seen(shelfSel);
    if (!el) return;
    // En el juego la parte puede estar ya a la vista: solo se baja si hace falta
    const top = el.getBoundingClientRect().top;
    const head = window.innerWidth < 768 ? 76 : 124;
    if (pathname === "/juego" && top >= head && top < window.innerHeight * 0.4) return;
    window.scrollTo({ top: top + window.scrollY - head, behavior: "smooth" });
  }, [here, tab, at, shelfSel, away, pathname]);

  // Al llegar a la pestaña: un «clac»
  useEffect(() => {
    if (here) sounds.select();
  }, [here, step]);

  // El último paso, con confeti
  useEffect(() => {
    if (step === n + 1) {
      sounds.coins();
      haptic([10, 30, 10]);
      rain(["🎉", "✨", "📚", "⭐"], 40, 2400);
    }
  }, [step, n]);

  function finish(go: string) {
    sounds.done();
    setClosed(true);
    startSave(async () => {
      await saveTourStep(99).catch(() => {});
      router.push(go);
      router.refresh();
    });
  }

  function skip() {
    if (
      confirm(
        "¿Saltar el recorrido? Puedes verlo cuando quieras tocando tu foto, arriba a la derecha.",
      )
    )
      finish(pathname);
  }

  function next() {
    sounds.tick();
    if (nextAt >= 0) setAt(nextAt);
    else setStep(step + 1);
  }

  function back() {
    sounds.tick();
    if (prevAt >= 0) setAt(prevAt);
    else setStep(step - 1);
  }

  // Si ha llegado a una parte que no está en esta pantalla, se pasa sola a la siguiente
  const skipPart = here && !!p && page < 0;
  useEffect(() => {
    if (!skipPart) return;
    const t = setTimeout(() => {
      if (nextAt >= 0) setAt(nextAt);
      else if (prevAt >= 0) setAt(prevAt);
    }, 0);
    return () => clearTimeout(t);
  }, [skipPart, nextAt, prevAt]);

  if (closed) return null;

  // ---------- Bienvenida ----------
  if (step === 0) {
    return (
      <div className="fixed inset-0 z-[80] grid place-items-center bg-[#05070f]/80 p-4 backdrop-blur-sm">
        <div className={`${card} max-h-[calc(100dvh-32px)] w-full max-w-[460px] overflow-y-auto p-7 text-center max-sm:p-5 sm:p-9`}>
          <Bola name="inicio" size={72} className="mx-auto block" />
          <h2 className="mt-4 text-[28px] font-semibold leading-tight tracking-[-0.02em]">
            ¡Hola, {name.split(" ")[0]}!
          </h2>
          <p className="mt-3 text-[17px] leading-snug text-white/75">
            Antes de nada, te enseño la escuela. Tarda{" "}
            <b className="text-white">2 minutos</b>.
            <span className="max-sm:hidden"> Tiene {n} pestañas, como las habitaciones de una casa:</span>
          </p>
          <div
            className={`mt-6 grid gap-2 max-sm:hidden ${n > 4 ? "grid-cols-4" : "grid-cols-4"}`}
          >
            {tabs.map((t, i) => (
              <div
                key={t.href}
                className="flex flex-col items-center gap-1 rounded-2xl bg-white/[.06] px-1 py-3 text-white/85 ring-1 ring-white/10"
              >
                {ICONS[t.href]}
                <span className="text-[11.5px] font-medium">
                  {i + 1}. {t.label}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-5 text-[15px] text-white/60">
            Tú vas tocando cada pestaña y yo te digo para qué sirve.
          </p>
          <button
            onClick={() => {
              sounds.select();
              setStep(1);
            }}
            className={`${primary} mt-6 w-full py-4 text-[17px]`}
            autoFocus
          >
            Empezamos →
          </button>
          <button
            onClick={skip}
            className="mt-4 max-sm:mt-2 max-sm:min-h-12 text-[14px] text-white/70 hover:text-white/80"
          >
            Ya la conozco, saltar
          </button>
        </div>
      </div>
    );
  }

  // ---------- Final ----------
  if (step > n) {
    return (
      <div className="fixed inset-0 z-[80] grid place-items-center bg-[#05070f]/80 p-4 backdrop-blur-sm">
        <div className={`${card} max-h-[calc(100dvh-32px)] w-full max-w-[460px] overflow-y-auto p-7 text-center max-sm:p-5 sm:p-9`}>
          <Bola name="logros" size={72} className="mx-auto block" />
          <h2 className="mt-4 text-[28px] font-semibold leading-tight tracking-[-0.02em]">
            ¡Ya conoces la escuela!
          </h2>
          <p className="mt-3 text-[17px] leading-snug text-white/75">
            Ahora, tu primer paso de verdad: la primera lección de{" "}
            <b className="text-white">«Empieza aquí»</b>. Son 4 lecciones cortas.
          </p>
          <button
            onClick={() => finish(map.first)}
            className={`${primary} mt-7 w-full py-4 text-[17px]`}
            autoFocus
          >
            Ver mi primera lección →
          </button>
          <button
            onClick={() => setStep(1)}
            className="mt-4 max-sm:mt-2 max-sm:min-h-12 text-[14px] text-white/70 hover:text-white/80"
          >
            Repetir el recorrido
          </button>
          <p className="mt-4 text-[13px] text-white/40">
            Puedes volver a verlo cuando quieras tocando tu foto, arriba a la
            derecha.
          </p>
        </div>
      </div>
    );
  }

  if (!tab) return null;
  const counter = (
    <div className="flex items-center gap-2">
      <span className="text-[12px] font-semibold uppercase tracking-[.14em] text-[#64b5ff]">
        Paso {step} de {n}
      </span>
      <span className="flex gap-1">
        {tabs.map((t, i) => (
          <span
            key={t.href}
            className={`h-1.5 rounded-full ${i + 1 < step ? "w-1.5 bg-[#64b5ff]" : i + 1 === step ? "w-4 bg-white" : "w-1.5 bg-white/25"}`}
          />
        ))}
      </span>
    </div>
  );

  // ---------- Toca la pestaña ----------
  if (!here) {
    const vh = typeof window === "undefined" ? 800 : window.innerHeight;
    const vw = typeof window === "undefined" ? 400 : window.innerWidth;
    const below = rect ? rect.top < vh / 2 : false;
    // En el móvil, las pestañas que no están en la barra de abajo se abren desde tu inicial, arriba
    const inMore = !!rect && below && !studyMode && !MOBILE_MAIN.has(tab.href) && vw < 768;
    const w = Math.min(360, vw - 24);
    const left = rect
      ? Math.min(Math.max(12, rect.left + rect.width / 2 - w / 2), vw - w - 12)
      : (vw - w) / 2;
    const go = () => {
      sounds.select();
      haptic(10);
      router.push(tab.href);
    };
    return (
      <div className="fixed inset-0 z-[80]" onClick={() => sounds.tick()}>
        {rect ? (
          <button
            aria-label={`Abrir ${tab.label}`}
            onClick={(e) => {
              e.stopPropagation();
              go();
            }}
            className="tour-hole absolute rounded-2xl"
            style={{
              left: rect.left - 6,
              top: rect.top - 6,
              width: rect.width + 12,
              height: rect.height + 12,
            }}
          />
        ) : (
          <div className="absolute inset-0 bg-[#05070f]/75" />
        )}
        <div
          className={`${card} absolute p-5`}
          style={{
            width: w,
            left,
            ...(rect
              ? below
                ? { top: rect.bottom + 20 }
                : { bottom: vh - rect.top + 20 }
              : { top: "35%" }),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {counter}
          <p className="mt-3 text-[21px] font-semibold leading-snug">
            {step === 1 ? "Empezamos por " : "Ahora, "}
            <span className="text-[#64b5ff]">{tab.label}</span>.
          </p>
          <p className="mt-1 text-[16px] text-white/70">
            {inMore ? "Está en tu página: toca tu foto, arriba ↑" : rect ? `Tócala tú ${below ? "arriba ↑" : "abajo ↓"}` : "La encuentras tocando tu foto, arriba a la derecha."}
          </p>
          {!rect && (
            <button onClick={go} className={`${primary} mt-4 w-full`}>
              Ir a {tab.label} →
            </button>
          )}
          <div className="mt-4 flex items-center justify-between text-[13px]">
            {step > 1 ? (
              <button
                onClick={() => setStep(step - 1)}
                className="text-white/70 hover:text-white max-sm:min-h-12 max-sm:pr-4"
              >
                ‹ Atrás
              </button>
            ) : (
              <span />
            )}
            <button
              onClick={skip}
              className="text-white/70 hover:text-white/80 max-sm:min-h-12"
            >
              Saltar recorrido
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Toca el botón de otra pantalla del juego ----------
  if (away && p) {
    const vw = typeof window === "undefined" ? 400 : window.innerWidth;
    const w = Math.min(380, vw - 24);
    const left = tapRect
      ? Math.min(Math.max(12, tapRect.left + tapRect.width / 2 - w / 2), vw - w - 12)
      : (vw - w) / 2;
    const go = () => {
      sounds.select();
      haptic(10);
      router.push(p.path!);
    };
    return (
      <div className="fixed inset-0 z-[80]" onClick={() => sounds.tick()}>
        {tapRect ? (
          <button
            aria-label={`Abrir ${GAME_PARTS[p.path!] ?? p.title}`}
            onClick={(e) => {
              e.stopPropagation();
              go();
            }}
            className="tour-hole absolute rounded-full"
            style={{
              left: tapRect.left - 6,
              top: tapRect.top - 6,
              width: tapRect.width + 12,
              height: tapRect.height + 12,
            }}
          />
        ) : (
          <div className="absolute inset-0 bg-[#05070f]/75" />
        )}
        <div
          key={`${step}-${at}`}
          className={`${card} absolute p-5`}
          style={{ width: w, left, top: tapRect ? tapRect.bottom + 20 : "35%" }}
          onClick={(e) => e.stopPropagation()}
        >
          <span className="text-[12px] font-semibold uppercase tracking-[.14em] text-[#64b5ff]">{tab.label}</span>
          <p className="mt-2 text-[21px] font-semibold leading-snug">
            Ahora, <span className="text-[#64b5ff]">{GAME_PARTS[p.path!] ?? p.title}</span>.
          </p>
          <p className="mt-1 text-[16px] text-white/70">Tócalo tú {tapRect ? "arriba ↑" : ""}</p>
          {!tapRect && (
            <button onClick={go} className={`${primary} mt-4 w-full`}>
              Ir a {GAME_PARTS[p.path!] ?? p.title} →
            </button>
          )}
          <div className="mt-4 flex items-center justify-between text-[13px]">
            <button
              onClick={back}
              className="text-white/70 hover:text-white max-sm:min-h-12 max-sm:pr-4"
            >
              ‹ Atrás
            </button>
            <button onClick={skip} className="text-white/70 hover:text-white/80 max-sm:min-h-12">
              Saltar recorrido
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Una parte de la página iluminada (apartados de Cursos, partes del Juego y de Objetivos) ----------
  if (p?.spot) {
    const sh = p.shelf;
    const spots = pages.filter((x) => x.spot);
    const vh = typeof window === "undefined" ? 800 : window.innerHeight;
    const vw = typeof window === "undefined" ? 400 : window.innerWidth;
    const mobile = vw < 768;
    // El hueco no baja más allá de la tarjeta (en el móvil, la tarjeta ocupa la mitad de abajo)
    const camino = sh?.name === "El camino";
    // El camino es lo importante: su tarjeta es más alta (para ver del 1 al 5) y el hueco, más bajo
    const limit = mobile ? vh * (camino ? 0.4 : 0.46) - 84 : vh - 24;
    const hole = shelfRect
      ? {
          left: Math.max(6, shelfRect.left - 10),
          top: Math.max(6, shelfRect.top - 10),
          width: Math.min(vw - 12, shelfRect.width + 20),
          height: Math.max(60, Math.min(shelfRect.height + 20, limit - Math.max(6, shelfRect.top - 10))),
        }
      : null;
    const last = nextAt < 0;
    return (
      <>
        <div className="fixed inset-0 z-[79]" onClick={() => sounds.tick()}>
          {hole ? (
            <button
              aria-label={`Siguiente apartado`}
              onClick={(e) => {
                e.stopPropagation();
                haptic(10);
                next();
              }}
              className="tour-hole absolute rounded-[22px]"
              style={hole}
            />
          ) : (
            <div className="absolute inset-0 bg-[#05070f]/70" />
          )}
        </div>
        <div
          key={`${step}-${at}`}
          className={`${card} fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+70px)] z-[80] flex ${camino ? "max-h-[60vh]" : "max-h-[44vh] max-sm:max-h-[54vh]"} flex-col md:inset-x-auto md:bottom-6 md:right-6 md:w-[400px] md:max-h-[70vh]`}
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-1 pt-4 md:px-6 md:pt-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[.14em] text-[#64b5ff]">
                {tab.label}
                {p.label ? ` · ${p.label}` : ""}
              </span>
              <span className="text-[12px] text-white/45">
                {spots.indexOf(p) + 1} de {spots.length}
              </span>
            </div>
            <h2 className="mt-2 text-[21px] font-semibold leading-tight tracking-[-0.01em]">
              <EmojiIcon emoji={p.emoji} size={26} className="-my-1 mr-1.5 align-middle" />{p.title}
              {sh && (
                <span className="ml-2 text-[13px] font-normal text-white/45">
                  {sh.courses.length} {sh.name === "Apps" ? (sh.courses.length === 1 ? "app" : "apps") : sh.courses.length === 1 ? "curso" : "cursos"}
                </span>
              )}
            </h2>
            {p.like && <p className="mt-1.5 text-[15.5px] leading-snug text-white/85">{p.like}</p>}
            {p.items.length > 0 && (
              <ul className="mt-2.5 space-y-1.5">
                {p.items.map((it, i) => (
                  <li key={i} className="flex gap-2.5 text-[14.5px] leading-snug text-white/80">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#64b5ff]" />
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            )}
            {!sh ? null : camino ? (
              <ol className="mt-3 space-y-1">
                {sh.courses.map((c, i) => {
                  const [e, d] = ROUTE[c.num ?? -1] ?? ["📘", c.description];
                  return (
                    <li key={c.title} className="flex items-center gap-2.5 rounded-xl bg-white/[.05] px-2.5 py-1.5 ring-1 ring-white/[.07]">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#0a72ef] text-[12px] font-bold">
                        {c.num ?? i}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[14px] font-semibold leading-tight">
                          <EmojiIcon emoji={e} size={20} className="-my-1 mr-1 align-middle" />{c.title}
                        </span>
                        <span className="block text-[12.5px] leading-snug text-white/60">{d}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              !(sh.courses.length === 1 && sh.courses[0].title === sh.name) && (
                <p className="mt-2 text-[13.5px] leading-snug text-white/55">
                  {sh.courses.map((c) => c.title).join(" · ")}
                </p>
              )
            )}
            {p.tip && (
              <p className="mt-3 rounded-2xl bg-[#0a72ef]/15 px-4 py-2.5 text-[14px] leading-snug text-white/85 ring-1 ring-[#0a72ef]/30">
                {p.tip}
              </p>
            )}
          </div>
          <div className="shrink-0 border-t border-white/[.07] px-5 pb-3 pt-3 md:px-6">
            <div className="flex items-center gap-3">
              <button
                onClick={back}
                className="ps-sel rounded-full px-4 py-3 text-[15px] text-white/60 ring-1 ring-white/15 hover:text-white"
              >
                ‹
              </button>
              <button onClick={next} className={`${primary} flex-1`}>
                {phone && !(last && step === n)
                  ? "Seguir →"
                  : last
                  ? step === n
                    ? "Terminar →"
                    : `Siguiente: ${tabs[step].label} →`
                  : `Siguiente: ${allPages[nextAt].title} ${tab.href === "/juego" ? "→" : "↓"}`}
              </button>
            </div>
            <button
              onClick={skip}
              className="mt-2 max-sm:mt-1 max-sm:min-h-11 block w-full text-center text-[13px] text-white/70 hover:text-white/70"
            >
              Saltar recorrido
            </button>
          </div>
        </div>
      </>
    );
  }

  // ---------- Qué es esta pestaña ----------
  const isRoute = p.kind === "route";
  const isMap = p.kind === "map";
  const path = map.main.filter((sh) => sh.name === "Bienvenida" || sh.name === "El camino").flatMap((sh) => sh.courses);
  return (
    <div
      key={`${step}-${at}`}
      className={`${card} fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+70px)] z-[80] flex ${isRoute || isMap ? "max-h-[76vh]" : "max-h-[64vh]"} flex-col md:inset-x-auto md:bottom-6 md:right-6 md:w-[430px] md:max-h-[80vh]`}
    >
      {/* El texto se desplaza dentro; los botones de abajo siempre se ven */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-1 pt-5 md:px-6 md:pt-6">
        {counter}
        <div className="mt-3 flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/[.08] text-[28px] ring-1 ring-white/10">
            <EmojiIcon emoji={p.emoji} size={40} fallback={TAB_BOLA[tab?.href ?? ""] ?? "inicio"} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.01em]">
              {p.title}
            </h2>
            {pages.length > 1 && (
              <p className="text-[12px] text-white/45">
                {page + 1} de {pages.length}
              </p>
            )}
          </div>
        </div>
        <p className="mt-3 text-[16.5px] font-medium leading-snug text-white">
          {p.like}
        </p>
        {isMap ? (
          <>
            <ol className="mt-3 space-y-1">
              {map.main.map((sh, i) => {
                const [e, d] = SHELVES[sh.name] ?? ["📚", ""];
                const camino = sh.name === "El camino";
                return (
                  <li
                    key={sh.name}
                    className={`flex gap-3 rounded-2xl px-3 py-2 ring-1 ${camino ? "bg-[#0a72ef]/20 ring-[#0a72ef]/40" : "bg-white/[.05] ring-white/[.07]"}`}
                  >
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#0a72ef] text-[12.5px] font-bold">
                      {i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[14.5px] font-semibold leading-tight">
                        <EmojiIcon emoji={e} size={20} className="-my-1 mr-1 align-middle" />{sh.name}
                        <span className="ml-1.5 text-[12px] font-normal text-white/45">
                          {sh.courses.length === 1 ? "1 curso" : `${sh.courses.length} cursos`}
                        </span>
                      </span>
                      {d && (
                        <span className="block text-[12.5px] leading-snug text-white/70">
                          {d}
                        </span>
                      )}
                      {!(sh.courses.length === 1 && sh.courses[0].title === sh.name) && (
                      <span className="mt-0.5 block text-[12px] leading-snug text-white/45">
                        {camino
                          ? "Te lo enseño en orden en la página siguiente →"
                          : sh.courses.map((c) => c.title).join(" · ")}
                      </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
            {map.extras.length > 0 && (
              <p className="mt-3 text-[13.5px] leading-snug text-white/70">
                <b className="text-white">Y además, para cuando quieras:</b>{" "}
                {map.extras
                  .map((sh) => {
                    const [, d] = SHELVES[sh.name] ?? ["", ""];
                    return `${sh.name} (${sh.courses.length} cursos${d ? `: ${d.replace(/\.$/, "").toLowerCase()}` : ""})`;
                  })
                  .join("; ")}
                .
              </p>
            )}
          </>
        ) : isRoute ? (
          <ol className="mt-3 space-y-1">
            {path.map((c, i) => {
              const [e, d] = ROUTE[c.num ?? -1] ?? ["📘", c.description];
              return (
                <li
                  key={c.title}
                  className="flex items-center gap-3 rounded-2xl bg-white/[.05] px-3 py-2 ring-1 ring-white/[.07]"
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#0a72ef] text-[12.5px] font-bold">
                    {c.num ?? i}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14.5px] font-semibold leading-tight">
                      <EmojiIcon emoji={e} size={20} className="-my-1 mr-1 align-middle" />{c.num ? `${String(c.num).padStart(2, "0")} · ` : ""}
                      {c.title}
                    </span>
                    <span className="block text-[12.5px] leading-snug text-white/60">
                      {d}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          <ul className="mt-3 space-y-2">
            {p.items.map((it, i) => (
              <li
                key={i}
                className="flex gap-2.5 text-[15px] leading-snug text-white/80"
              >
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#64b5ff]" />
                <span>{it}</span>
              </li>
            ))}
          </ul>
        )}
        {p.tip && (
          <p className="mt-4 rounded-2xl bg-[#0a72ef]/15 px-4 py-3 text-[14.5px] leading-snug text-white/85 ring-1 ring-[#0a72ef]/30">
            {p.tip}
          </p>
        )}
      </div>
      <div className="shrink-0 border-t border-white/[.07] px-5 pb-3 pt-3 md:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={back}
            className="ps-sel rounded-full px-4 py-3 text-[15px] text-white/60 ring-1 ring-white/15 hover:text-white"
          >
            ‹
          </button>
          <button onClick={next} className={`${primary} flex-1`}>
            {nextAt >= 0
              ? "Seguir →"
              : step === n
                ? "Terminar →"
                : `Siguiente: ${tabs[step].label} →`}
          </button>
        </div>
        <button
          onClick={skip}
          className="mt-2 max-sm:mt-1 max-sm:min-h-11 block w-full text-center text-[13px] text-white/70 hover:text-white/70"
        >
          Saltar recorrido
        </button>
      </div>
    </div>
  );
}
