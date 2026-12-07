"use client";

import { useEffect, useRef } from "react";
import { embedHtml, toEmbed } from "@/lib/courses/video";
import { uploadFile } from "@/components/ui/UploadButton";

type Cmd = { label: React.ReactNode; title: string; cmd: string; value?: string };

const CMDS: Cmd[] = [
  { label: <b>B</b>, title: "Negrita", cmd: "bold" },
  { label: <i>I</i>, title: "Cursiva", cmd: "italic" },
  { label: <u>U</u>, title: "Subrayado", cmd: "underline" },
  { label: "H2", title: "Título", cmd: "formatBlock", value: "h2" },
  { label: "H3", title: "Subtítulo", cmd: "formatBlock", value: "h3" },
  { label: "¶", title: "Párrafo normal", cmd: "formatBlock", value: "p" },
  { label: "• Lista", title: "Lista", cmd: "insertUnorderedList" },
  { label: "1. Lista", title: "Lista numerada", cmd: "insertOrderedList" },
  { label: "❝", title: "Cita", cmd: "formatBlock", value: "blockquote" },
  { label: "🔗", title: "Enlace", cmd: "link" },
  { label: "🖼 Imagen", title: "Imagen", cmd: "image" },
  { label: "▶ Vídeo", title: "Vídeo de YouTube, Vimeo, Loom…", cmd: "video" },
  { label: "—", title: "Separador", cmd: "insertHorizontalRule" },
  { label: "⌫", title: "Quitar formato", cmd: "removeFormat" },
];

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
  placeholder = "Escribe aquí el contenido de la lección… (pega un enlace de YouTube y se convierte en vídeo)",
}: {
  name?: string;
  initial: string;
  onChange?: (html: string) => void;
  bare?: boolean;
  placeholder?: string;
}) {
  const area = useRef<HTMLDivElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const imgInput = useRef<HTMLInputElement>(null);

  // El HTML inicial se pone una sola vez: si lo pasáramos en cada render, el cursor saltaría al guardar.
  useEffect(() => {
    if (area.current) area.current.innerHTML = initial;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sync = () => {
    const html = area.current?.innerHTML ?? "";
    if (hidden.current) hidden.current.value = html;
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
      alert("No reconozco ese enlace. Prueba con uno de YouTube, Vimeo, Loom, Wistia o Google Drive.");
      return;
    }
    exec("insertHTML", html);
  }

  async function insertImages(files: File[]) {
    for (const f of files.filter((f) => f.type.startsWith("image/"))) {
      try {
        exec("insertImage", await uploadFile(f, "image"));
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
    } else if (c.cmd === "video") {
      const url = prompt("Pega el enlace del vídeo (YouTube, Vimeo, Loom…)");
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
    if (text && !/\s/.test(text) && toEmbed(text) && toEmbed(text)?.type !== "file") {
      e.preventDefault();
      insertVideo(text);
      return;
    }
    // Pegar como texto limpio (sin estilos raros de otras webs)
    if (!e.clipboardData.types.includes("text/html")) return;
    e.preventDefault();
    exec("insertText", e.clipboardData.getData("text/plain"));
  }

  return (
    <div className={bare ? "" : "overflow-hidden rounded-lg border border-line focus-within:border-ink-2"}>
      <div
        className={`flex flex-wrap gap-0.5 p-1.5 ${
          bare ? "sticky top-[72px] z-[5] rounded-lg border border-line bg-white/95 backdrop-blur" : "border-b border-line bg-page"
        }`}
      >
        {CMDS.map((c) => (
          <button
            key={c.title}
            type="button"
            title={c.title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run(c)}
            className="min-w-8 rounded-md px-2 py-1 text-sm text-ink-2 hover:bg-page"
          >
            {c.label}
          </button>
        ))}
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
      {name && <input ref={hidden} type="hidden" name={name} defaultValue={initial} />}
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
        className={`prose-lesson min-h-[200px] outline-none ${bare ? "rounded-lg px-1 py-4 hover:bg-page/60 focus:bg-transparent" : "p-4"}`}
      />
    </div>
  );
}
