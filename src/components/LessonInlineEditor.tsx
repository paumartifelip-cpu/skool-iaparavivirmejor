"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteLesson, patchLesson } from "@/lib/client-actions";
import type { Lesson } from "@/lib/queries";
import { toEmbed } from "@/lib/video";
import CompleteButton from "./CompleteButton";
import RichTextEditor from "./RichTextEditor";
import { uploadFile } from "./UploadButton";
import VideoPlayer from "./VideoPlayer";
import { TrashIcon } from "./icons";

type Status = "idle" | "saving" | "saved" | "error";
type Patch = Parameters<typeof patchLesson>[1];

/** Lección editable directamente en la página, con guardado automático. */
export default function LessonInlineEditor({ lesson, done }: { lesson: Lesson; done: boolean }) {
  const [status, setStatus] = useState<Status>("idle");
  const [video, setVideo] = useState(lesson.video_url ?? "");
  const [published, setPublished] = useState(lesson.published === 1);
  const pending = useRef<Patch>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [, startDelete] = useTransition();

  async function flush() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const patch = pending.current;
    if (!Object.keys(patch).length) return;
    pending.current = {};
    setStatus("saving");
    try {
      await patchLesson(lesson.id, patch);
      setStatus("saved");
    } catch {
      pending.current = { ...patch, ...pending.current };
      setStatus("error");
    }
  }

  function save(patch: Patch, delay = 800) {
    pending.current = { ...pending.current, ...patch };
    setStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, delay);
  }

  // Guardar lo pendiente si se cambia de lección o se cierra la pestaña
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (Object.keys(pending.current).length) e.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setVideoAndSave(url: string) {
    setVideo(url);
    save({ video_url: url || null }, 0);
  }

  return (
    <article className="flex flex-col gap-4">
      {/* Barra de herramientas */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-page px-4 py-2 text-sm">
        <div className="flex items-center gap-4">
          <button
            type="button"
            className="flex items-center gap-2 font-medium"
            onClick={() => {
              setPublished(!published);
              save({ published: !published }, 0);
            }}
          >
            <span className={`relative h-6 w-11 rounded-full transition ${published ? "bg-brand" : "bg-line"}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${published ? "left-[22px]" : "left-0.5"}`} />
            </span>
            {published ? "Publicada" : "Borrador (solo la ves tú)"}
          </button>
          <SaveStatus status={status} onRetry={flush} />
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/classroom/${lesson.course_id}?md=${lesson.id}&preview=1`} className="rounded-lg px-3 py-1.5 font-medium text-mute hover:bg-white hover:text-ink">
            👁 Ver como alumno
          </Link>
          <button
            title="Eliminar lección"
            onClick={() => {
              if (confirm(`¿Eliminar la lección «${lesson.title}»?`)) startDelete(() => deleteLesson(lesson.id));
            }}
            className="grid h-8 w-8 place-items-center rounded-lg text-mute hover:bg-white hover:text-badge"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Título */}
      <div className="flex items-start justify-between gap-4">
        <input
          defaultValue={lesson.title}
          onChange={(e) => save({ title: e.target.value })}
          onBlur={flush}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          placeholder="Título de la lección"
          autoFocus={lesson.title === "Nueva lección"}
          onFocus={(e) => lesson.title === "Nueva lección" && e.currentTarget.select()}
          className="-mx-2 min-w-0 flex-1 rounded-lg px-2 py-1 text-[26px] font-bold leading-tight outline-none hover:bg-page focus:bg-page"
        />
        <CompleteButton lessonId={lesson.id} done={done} />
      </div>

      {/* Vídeo */}
      {video ? (
        <div className="lesson-media group relative">
          <VideoPlayer url={video} />
          <div className="absolute right-3 top-3 flex gap-2 opacity-0 transition group-hover:opacity-100">
            <button
              onClick={() => {
                const url = prompt("Pega el nuevo enlace del vídeo", video.startsWith("/media/") ? "" : video);
                if (url !== null && url.trim()) setVideoAndSave(url.trim());
              }}
              className="rounded-lg bg-white/95 px-3 py-1.5 text-sm font-medium shadow hover:bg-white"
            >
              Cambiar vídeo
            </button>
            <button
              onClick={() => confirm("¿Quitar el vídeo de esta lección?") && setVideoAndSave("")}
              className="rounded-lg bg-white/95 px-3 py-1.5 text-sm font-medium text-badge shadow hover:bg-white"
            >
              Quitar
            </button>
          </div>
        </div>
      ) : (
        <div className="lesson-media">
          <VideoDrop onVideo={setVideoAndSave} />
        </div>
      )}

      {/* Contenido */}
      <RichTextEditor bare initial={lesson.content} onChange={(html) => save({ content: html }, 1200)} />
    </article>
  );
}

function SaveStatus({ status, onRetry }: { status: Status; onRetry: () => void }) {
  if (status === "saving") return <span className="text-mute">Guardando…</span>;
  if (status === "saved") return <span className="text-brand">Guardado ✓</span>;
  if (status === "error")
    return (
      <button onClick={onRetry} className="text-badge underline">
        No se pudo guardar — reintentar
      </button>
    );
  return <span className="text-mute">Los cambios se guardan solos</span>;
}

/** Caja para poner el vídeo: pegar un enlace o arrastrar/subir un archivo. */
function VideoDrop({ onVideo }: { onVideo: (url: string) => void }) {
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  function tryLink(value: string) {
    const v = value.trim();
    if (!v) return;
    if (toEmbed(v)) {
      setError(null);
      onVideo(v);
    } else {
      setError("No reconozco ese enlace. Prueba con uno de YouTube, Vimeo, Loom, Wistia o Google Drive.");
    }
  }

  async function upload(file: File) {
    setError(null);
    setPct(0);
    try {
      onVideo(await uploadFile(file, "video", setPct));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPct(null);
    }
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f) upload(f);
        else tryLink(e.dataTransfer.getData("text/plain"));
      }}
      className={`flex aspect-video w-full flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed p-6 text-center transition ${
        over ? "border-brand bg-brand/5" : "border-line bg-page/50"
      }`}
    >
      {pct !== null ? (
        <div className="w-full max-w-sm">
          <p className="mb-2 font-medium">Subiendo vídeo… {pct}%</p>
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-brand transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-sm text-mute">No cierres esta página hasta que termine.</p>
        </div>
      ) : (
        <>
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#ff0033] shadow">
            <svg viewBox="0 0 24 24" className="ml-0.5 h-7 w-7 fill-white"><path d="M8 5v14l11-7z" /></svg>
          </div>
          <div>
            <p className="text-[17px] font-bold">Añade el vídeo de la lección</p>
            <p className="text-sm text-mute">Pega el enlace de YouTube (o Vimeo, Loom, Drive) y listo</p>
          </div>
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onPaste={(e) => {
              const t = e.clipboardData.getData("text/plain");
              if (toEmbed(t)) {
                e.preventDefault();
                setLink(t);
                tryLink(t);
              }
            }}
            onKeyDown={(e) => e.key === "Enter" && tryLink(link)}
            placeholder="https://www.youtube.com/watch?v=…"
            className="w-full max-w-md rounded-lg border border-line bg-white px-4 py-3 text-center text-[15px] outline-none focus:border-ink-2"
          />
          {error && <p className="text-sm text-badge">{error}</p>}
          <p className="text-sm text-mute">
            o{" "}
            <button onClick={() => fileInput.current?.click()} className="font-medium text-ink underline">
              sube un archivo de vídeo
            </button>{" "}
            (también puedes arrastrarlo aquí)
          </p>
          <input
            ref={fileInput}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,.m4v"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) upload(f);
            }}
          />
        </>
      )}
    </div>
  );
}
