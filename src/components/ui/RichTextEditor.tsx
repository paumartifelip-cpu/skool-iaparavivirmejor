"use client";

import { useEffect, useRef, useState } from "react";
import { embedHtml } from "@/lib/courses/video";
import { uploadFile } from "@/components/ui/UploadButton";

type Cmd = { label: string; icon: React.ReactNode; title: string; cmd: string; value?: string };

const I = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

/** Lo básico, que entiende cualquiera: un dibujo y una palabra. Es todo lo que ve un alumno. */
const BASIC: Cmd[] = [
  { label: "Negrita", icon: <b className="text-[15px] leading-none">B</b>, title: "Poner en negrita el texto seleccionado", cmd: "bold" },
  { label: "Lista", icon: <I d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />, title: "Lista con puntos", cmd: "insertUnorderedList" },
  { label: "Enlace", icon: <I d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />, title: "Convertir el texto seleccionado en enlace", cmd: "link" },
  { label: "Foto", icon: <I d="M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01" />, title: "Subir una foto", cmd: "image" },
  { label: "Vídeo", icon: <I d="M4 6h11v12H4zM15 10l5-3v10l-5-3" />, title: "Poner un vídeo o una publicación (YouTube, Instagram, TikTok, X, Facebook…)", cmd: "video" },
];

/** Para las lecciones (solo el admin): el título va delante y el resto, escondido en «Más opciones». */
const LESSON_FIRST: Cmd = { label: "Título", icon: <I d="M5 5v14M19 5v14M5 12h14" />, title: "Título de sección", cmd: "formatBlock", value: "h2" };
const MORE: Cmd[] = [
  { label: "Subtítulo", icon: <I d="M7 7v10M17 7v10M7 12h10" />, title: "Título pequeño", cmd: "formatBlock", value: "h3" },
  { label: "Texto normal", icon: <I d="M5 7h14M5 12h14M5 17h9" />, title: "Volver a texto normal", cmd: "formatBlock", value: "p" },
  { label: "Cursiva", icon: <i className="font-serif text-[15px] leading-none">I</i>, title: "Cursiva", cmd: "italic" },
  { label: "Subrayado", icon: <u className="text-[15px] leading-none">U</u>, title: "Subrayado", cmd: "underline" },
  { label: "Pasos 1, 2, 3", icon: <I d="M10 6h10M10 12h10M10 18h10M4 6h1v4M4 10h2M4 14h2l-2 4h2" />, title: "Lista numerada", cmd: "insertOrderedList" },
  { label: "Recuadro importante", icon: <I d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V16h8v-2.5A6 6 0 0 0 12 3z" />, title: "Recuadro para lo importante", cmd: "callout" },
  { label: "Cita", icon: <I d="M7 7h4v4H7zM7 11c0 3-1 5-3 6M15 7h4v4h-4zM15 11c0 3-1 5-3 6" />, title: "Cita", cmd: "formatBlock", value: "blockquote" },
  { label: "Texto para copiar", icon: <I d="M8 8l-4 4 4 4M16 8l4 4-4 4" />, title: "Bloque para copiar (prompts, código)", cmd: "formatBlock", value: "pre" },
  { label: "Botón", icon: <I d="M3 8h18v8H3zM8 12h8" />, title: "Botón grande que lleva a un enlace", cmd: "button" },
  { label: "Línea", icon: <I d="M4 12h16" />, title: "Línea separadora", cmd: "insertHorizontalRule" },
  { label: "Deshacer", icon: <I d="M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3" />, title: "Deshacer", cmd: "undo" },
  { label: "Quitar formato", icon: <I d="M6 4h12M12 4l-4 16M4 20l16-16" />, title: "Quitar el formato del texto seleccionado", cmd: "removeFormat" },
];

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * Editor de texto sencillo. Pegar un enlace de YouTube/Vimeo/Loom lo convierte en vídeo;
 * pegar o arrastrar una imagen la sube. Con `name` guarda el HTML en un input oculto;
 * con `onChange` avisa de cada cambio.
 */
export default function RichTextEditor({
  name,
  initial,
  onChange,
  bare,
  uploadKind = "image",
  placeholder = "Escribe aquí el contenido de la lección… (pega un enlace de YouTube y se convierte en vídeo)",
}: {
  name?: string;
  initial: string;
  onChange?: (html: string) => void;
  bare?: boolean;
  /** «public» en la Comunidad: es lo único que pueden subir los alumnos. */
  uploadKind?: "image" | "public";
  placeholder?: string;
}) {
  const [more, setMore] = useState(false);
  // En el móvil los botones de formato van plegados debajo: lo primero es escribir
  const [tools, setTools] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  // Lo que se envía con el formulario. Va en el estado: como valor inicial suelto, React lo devolvía al texto viejo al repintar
  const [value, setValue] = useState(initial);
  const imgInput = useRef<HTMLInputElement>(null);

  // El HTML inicial se pone una sola vez: si lo pasáramos en cada render, el cursor saltaría al guardar.
  useEffect(() => {
    if (area.current) area.current.innerHTML = initial;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sync = () => {
    const html = area.current?.innerHTML ?? "";
    if (name) setValue(html);
    onChange?.(html);
  };
  const exec = (cmd: string, value?: string) => {
    area.current?.focus();
    document.execCommand(cmd, false, value);
    sync();
  };

  function insertVideo(link: string) {
    const html = embedHtml(link);
    if (!html) {
      alert("No reconozco ese enlace. Prueba con uno de YouTube, Vimeo, Loom, Instagram, X (Twitter), TikTok o Facebook.");
      return;
    }
    exec("insertHTML", html);
  }

  async function insertImages(files: File[]) {
    for (const f of files.filter((f) => f.type.startsWith("image/"))) {
      try {
        exec("insertImage", await uploadFile(f, uploadKind));
      } catch (err) {
        alert((err as Error).message);
      }
    }
  }

  function run(c: Cmd) {
    if (c.cmd === "link") {
      const url = prompt("Pega el enlace (https://…)");
      if (url) exec("createLink", url);
    } else if (c.cmd === "image") {
      imgInput.current?.click();
    } else if (c.cmd === "callout") {
      exec("insertHTML", `<div class="callout"><p>Escribe aquí lo importante</p></div><p><br></p>`);
    } else if (c.cmd === "button") {
      const url = prompt("¿A qué enlace lleva el botón? (https://…)");
      if (!url || !/^https?:\/\//i.test(url.trim())) return;
      const text = prompt("Texto del botón", "Abrir") || "Abrir";
      exec("insertHTML", `<p><a class="lesson-btn" href="${esc(url.trim())}">${esc(text)}</a></p><p><br></p>`);
    } else if (c.cmd === "video") {
      const url = prompt("Pega el enlace del vídeo o de la publicación (YouTube, Instagram, TikTok, X, Facebook…)");
      if (url) insertVideo(url);
    } else {
      exec(c.cmd, c.value);
    }
  }

  function onPaste(e: React.ClipboardEvent) {
    const files = Array.from(e.clipboardData.files);
    if (files.some((f) => f.type.startsWith("image/"))) {
      e.preventDefault();
      void insertImages(files);
      return;
    }
    const text = e.clipboardData.getData("text/plain").trim();
    if (text && !/\s/.test(text) && /^https?:\/\//i.test(text)) {
      e.preventDefault();
      const html = embedHtml(text);
      // Vídeo o publicación de Instagram, X, TikTok, Facebook… se ve dentro; cualquier otra web, como enlace que se puede pulsar
      exec("insertHTML", html ?? `<a href="${esc(text)}">${esc(text)}</a>&nbsp;`);
      return;
    }
    // Pegar como texto limpio (sin estilos raros de otras webs)
    if (!e.clipboardData.types.includes("text/html")) return;
    e.preventDefault();
    exec("insertText", e.clipboardData.getData("text/plain"));
  }

  return (
    <div className={bare ? "" : "overflow-hidden rounded-lg border border-line focus-within:border-ink-2 max-sm:flex max-sm:flex-col max-sm:rounded-xl"}>
      {!bare && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setTools((x) => !x)}
          aria-expanded={tools}
          className="order-1 min-h-12 border-t border-line bg-page px-4 text-left text-[15px] font-medium text-ink-2 sm:hidden"
        >
          Foto, vídeo o negrita {tools ? "▴" : "▾"}
        </button>
      )}
      <div
        role="toolbar"
        aria-label="Formato del texto"
        className={`flex flex-wrap items-center gap-1 px-2 py-1.5 ${
          bare ? "sticky top-[72px] z-[5] rounded-[12px] border border-[#e3e3e3] bg-white/95 shadow-[0_1px_3px_rgba(0,0,0,.06)] backdrop-blur" : `border-b border-line bg-page max-sm:order-2 max-sm:border-b-0 ${tools ? "" : "max-sm:hidden"}`
        }`}
      >
        {(bare ? [LESSON_FIRST, ...BASIC] : BASIC).map((c: Cmd) => (
          <button
            key={c.title}
            type="button"
            title={c.title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run(c)}
            className="flex h-9 max-sm:h-12 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[14px] font-medium text-[#3c4043] hover:bg-[#e8eaed] hover:text-[#202124]"
          >
            <span className="grid w-[18px] place-items-center">{c.icon}</span>
            {c.label}
          </button>
        ))}
        {bare && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setMore((m) => !m)}
            className="h-9 max-sm:h-12 whitespace-nowrap rounded-full px-3 text-[14px] font-medium text-[#1a73e8] hover:bg-[#e8f0fe]"
          >
            {more ? "Menos opciones ▴" : "Más opciones ▾"}
          </button>
        )}
        {bare && more && <div className="flex w-full flex-wrap gap-1 border-t border-[#e3e3e3] pt-1.5">{MORE.map((c: Cmd) => (
          <button
            key={c.title}
            type="button"
            title={c.title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run(c)}
            className="flex h-9 max-sm:h-12 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[14px] font-medium text-[#3c4043] hover:bg-[#e8eaed] hover:text-[#202124]"
          >
            <span className="grid w-[18px] place-items-center">{c.icon}</span>
            {c.label}
          </button>
        ))}</div>}
      </div>
      <input
        ref={imgInput}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void insertImages(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      {name && <input type="hidden" name={name} value={value} readOnly />}
      <div
        ref={area}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={sync}
        onBlur={sync}
        onPaste={onPaste}
        onDrop={(e) => {
          const files = Array.from(e.dataTransfer.files);
          if (files.length) {
            e.preventDefault();
            void insertImages(files);
          }
        }}
        className={`prose-lesson min-h-[200px] outline-none ${bare ? "rounded-lg px-1 py-4 hover:bg-page/60 focus:bg-transparent" : "p-4 max-sm:min-h-[110px]"}`}
      />
    </div>
  );
}
