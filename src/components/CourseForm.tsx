"use client";

import { useState, useTransition } from "react";
import { saveCourse } from "@/lib/client-actions";
import Modal, { btnGhost, btnPrimary, inputCls } from "./Modal";
import UploadButton from "./UploadButton";
import CardFields from "./CardFields";

export type CourseInput = {
  id?: string;
  title: string;
  formal_title?: string | null;
  shelf?: string | null;
  description: string;
  cover: string | null;
  published: number;
  access: string;
  min_level: number;
  card_name?: string | null;
  card_ability?: string | null;
  card_image?: string | null;
  card_focus?: number | null;
  card_rarity?: string | null;
  card_active?: number | null;
};

export default function CourseForm({ course, onClose }: { course?: CourseInput; onClose: () => void }) {
  const [cover, setCover] = useState(course?.cover ?? "");
  const [access, setAccess] = useState(course?.access ?? "open");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(form: FormData) {
    setError(null);
    start(async () => {
      try {
        await saveCourse(form);
        onClose();
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  return (
    <Modal title={course?.id ? "Editar curso" : "Nuevo curso"} onClose={onClose} wide>
      <form action={submit} className="flex flex-col gap-4">
        {course?.id && <input type="hidden" name="id" value={course.id} />}
        <input type="hidden" name="cover" value={cover} />

        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Nombre del curso
          <input name="title" required maxLength={200} defaultValue={course?.title} className={inputCls} autoFocus />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          <span>
            Título formal <span className="font-normal text-mute">(para la «vista clásica», sin imágenes; si lo dejas vacío, se usa el nombre sin números, emojis ni mayúsculas)</span>
          </span>
          <input
            name="formal_title"
            maxLength={200}
            defaultValue={course?.formal_title ?? ""}
            placeholder="Introducción a la inteligencia artificial"
            className={inputCls}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          <span>
            Fila en la vista Cine <span className="font-normal text-mute">(los cursos con el mismo nombre de fila salen juntos; vacío = automático)</span>
          </span>
          <input
            name="shelf"
            maxLength={60}
            list="shelf-suggestions"
            defaultValue={course?.shelf ?? ""}
            placeholder="El camino · Herramientas de Google · Negocio…"
            className={inputCls}
          />
          <datalist id="shelf-suggestions">
            {["El camino", "Herramientas de IA", "Google", "Negocio y ventas", "Directos y podcasts", "Vida y viajes"].map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Descripción
          <textarea name="description" rows={3} maxLength={1000} defaultValue={course?.description} className={inputCls} />
        </label>

        <div className="flex flex-col gap-2 text-sm font-medium">
          Portada <span className="font-normal text-mute">(recomendado 1460 × 752 px)</span>
          <div className="flex items-center gap-4">
            <div className="aspect-[1.87] w-48 overflow-hidden rounded-lg border border-line bg-page">
              {cover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cover} alt="" className="h-full w-full object-cover" />
              )}
            </div>
            <div className="flex flex-col gap-2">
              <UploadButton kind="public" label={cover ? "Cambiar imagen" : "Subir imagen"} onUploaded={(u) => setCover(u)} />
              {cover && (
                <button type="button" onClick={() => setCover("")} className="text-left text-sm text-mute hover:text-badge">
                  Quitar portada
                </button>
              )}
            </div>
          </div>
        </div>

        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="mb-1.5 font-medium">Acceso</legend>
          {[
            ["open", "Abierto", "Todos los miembros pueden entrar"],
            ["level", "Desbloqueo por nivel", "Se abre al llegar a un nivel"],
            ["private", "Privado", "Solo lo ven los administradores"],
          ].map(([v, t, d]) => (
            <label key={v} className="flex items-start gap-2.5">
              <input type="radio" name="access" value={v} checked={access === v} onChange={() => setAccess(v)} className="mt-1" />
              <span>
                <span className="font-medium">{t}</span> <span className="text-mute">— {d}</span>
              </span>
            </label>
          ))}
          {access === "level" && (
            <label className="ml-6 flex items-center gap-2">
              Nivel mínimo
              <select name="min_level" defaultValue={course?.min_level ?? 2} className={`${inputCls} w-24`}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          )}
        </fieldset>

        <div className="flex flex-col gap-2 text-sm font-medium">
          🎴 Cromo del curso
          <CardFields
            initial={{
              name: course?.card_name,
              ability: course?.card_ability,
              image: course?.card_image,
              focus: course?.card_focus,
              rarity: course?.card_rarity,
              active: course?.card_active,
            }}
            fallbackImage={cover}
            fallbackName={course?.title}
          />
        </div>

        <label className="flex items-center gap-2.5 text-sm">
          <input type="checkbox" name="published" defaultChecked={course ? course.published === 1 : true} />
          <span className="font-medium">Publicado</span>
          <span className="text-mute">(si no, es un borrador que solo ves tú)</span>
        </label>

        {error && <p className="text-sm text-badge">{error}</p>}
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnGhost}>
            Cancelar
          </button>
          <button disabled={pending} className={btnPrimary}>
            {pending ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
