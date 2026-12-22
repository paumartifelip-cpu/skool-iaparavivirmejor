"use client";

import Coin from "@/components/rewards/coins/Coin";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { saveCourse } from "@/lib/core/client-actions";
import UploadButton from "@/components/ui/UploadButton";
import CardFields from "@/components/rewards/CardFields";
import { DIFFICULTY, difficultyOf } from "@/lib/courses/course-difficulty";
import { BADGES, badgeOf } from "@/lib/courses/course-badge";
import { levelName } from "@/lib/rewards/levels";
import Bola from "@/components/ui/Bola";
import { onForm } from "@/lib/core/on-form";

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
  unlock_days?: number | null;
  sequential?: number | null;
  difficulty?: number | null;
  after_course?: string | null;
  premiere_at?: string | null;
  badge?: string | null;
  bonus_coins?: number | null;
  total?: number;
  card_name?: string | null;
  card_ability?: string | null;
  card_image?: string | null;
  card_focus?: number | null;
  card_rarity?: string | null;
  card_active?: number | null;
};

const ACCESS = [
  { v: "open", icon: "🌍", t: "Abierto", d: "Todos entran" },
  { v: "level", icon: "⭐", t: "Por nivel", d: "Nivel mínimo" },
  { v: "time", icon: "⏳", t: "Por tiempo", d: "A los X días" },
  { v: "after", icon: "🔗", t: "Tras otro", d: "Otro curso antes" },
  { v: "date", icon: "📅", t: "Estreno", d: "En una fecha" },
  { v: "private", icon: "🔒", t: "Privado", d: "Solo admins" },
] as const;

/** ISO → valor de <input type="datetime-local"> en la hora de este ordenador. */
function toLocalInput(iso: string | null | undefined) {
  const t = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return "";
  const d = new Date(t - new Date(t).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}
/** Dentro de `days` días, a las 18:00 (hora de este ordenador). */
function at18(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(18, 0, 0, 0);
  return toLocalInput(d.toISOString());
}

const field =
  "w-full rounded-[14px] bg-black/[.04] px-4 py-2 text-[15px] outline-none ring-1 ring-transparent transition placeholder:text-mute/70 focus:bg-white focus:ring-black/15";
const label = "mb-1 flex items-baseline justify-between text-[13px] font-medium text-mute";

function Switch({ on, onChange, label: l, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`flex items-center gap-3 rounded-[16px] px-4 py-2.5 text-left ring-1 transition ${on ? "bg-white ring-black/15" : "bg-black/[.03] ring-transparent hover:bg-black/[.05]"}`}
    >
      <span className={`relative h-6 w-10 shrink-0 rounded-full transition ${on ? "bg-[#34c759]" : "bg-black/15"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold">{l}</span>
        <span className="block text-[12px] leading-snug text-mute">{hint}</span>
      </span>
    </button>
  );
}

/** Editar o crear un curso: todo a la vista en una sola pantalla, sin tener que bajar. */
export default function CourseForm({ course, others = [], onClose }: { course?: CourseInput; others?: { id: string; title: string }[]; onClose: () => void }) {
  const [cover, setCover] = useState(course?.cover ?? "");
  const [access, setAccess] = useState(course?.access ?? "open");
  const [level, setLevel] = useState(course?.min_level && course.min_level > 1 ? course.min_level : 2);
  const [days, setDays] = useState(course?.unlock_days && course.unlock_days > 0 ? course.unlock_days : 7);
  const [published, setPublished] = useState(course ? course.published === 1 : true);
  const [sequential, setSequential] = useState(course?.sequential === 1);
  const [difficulty, setDifficulty] = useState(course?.difficulty ?? 0);
  const reward = difficultyOf(difficulty, course?.total ?? 0);
  const [after, setAfter] = useState(course?.after_course ?? "");
  const [premiere, setPremiere] = useState(toLocalInput(course?.premiere_at) || at18(7));
  const [badge, setBadge] = useState(course?.badge ?? "");
  const [bonus, setBonus] = useState(course?.bonus_coins ?? 0);
  const premiereIso = premiere && !Number.isNaN(Date.parse(premiere)) ? new Date(premiere).toISOString() : "";
  const shownBadge = badgeOf(badge);
  const [title, setTitle] = useState(course?.title ?? "");
  const [desc, setDesc] = useState(course?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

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

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/50 p-3 backdrop-blur-sm sm:p-6" onMouseDown={onClose}>
      <form
        onSubmit={onForm(submit)}
        onMouseDown={(e) => e.stopPropagation()}
        className="flex max-h-[96dvh] w-full max-w-[1180px] flex-col overflow-hidden rounded-[32px] bg-[#f5f5f7] text-ink shadow-[0_40px_120px_-30px_rgba(0,0,0,.55)] ring-[3px] ring-[#ff9f0a]"
      >
        {course?.id && <input type="hidden" name="id" value={course.id} />}
        <input type="hidden" name="cover" value={cover} />
        <input type="hidden" name="access" value={access} />
        <input type="hidden" name="min_level" value={level} />
        <input type="hidden" name="unlock_days" value={days} />
        {published && <input type="hidden" name="published" value="on" />}
        {sequential && <input type="hidden" name="sequential" value="on" />}
        <input type="hidden" name="difficulty" value={difficulty} />
        <input type="hidden" name="after_course" value={after} />
        <input type="hidden" name="premiere_at" value={premiereIso} />
        <input type="hidden" name="badge" value={badge} />
        <input type="hidden" name="bonus_coins" value={bonus} />

        {/* Franja de modo edición: deja claro que esto no lo ven los alumnos */}
        <div className="flex shrink-0 items-center justify-center gap-2 bg-[repeating-linear-gradient(135deg,#ff9f0a_0_14px,#ffaa26_14px_28px)] px-4 py-1.5 text-[12px] font-bold uppercase tracking-[.14em] text-[#3d2300]">
          <span>Modo edición</span>
          <span className="opacity-50">·</span>
          <span className="normal-case tracking-normal">Solo administradores: los alumnos no ven esta pantalla</span>
        </div>

        {/* Cabecera */}
        <header className="flex shrink-0 items-center gap-4 px-6 pb-1 pt-3 sm:px-8">
          <h2 className="text-[24px] font-semibold tracking-[-0.02em]">{course?.id ? "Editar curso" : "Nuevo curso"}</h2>
          {course?.total !== undefined && <span className="text-[14px] text-mute">{course.total} lecciones</span>}
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => setPublished(!published)}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-semibold transition ${published ? "bg-[#34c759]/15 text-[#1f7a37]" : "bg-black/[.06] text-mute"}`}
          >
            <span className={`h-2 w-2 rounded-full ${published ? "bg-[#34c759]" : "bg-black/30"}`} />
            {published ? "Publicado" : "Borrador · solo tú"}
          </button>
          <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-black/[.06] text-[20px] leading-none text-ink-2 hover:bg-black/10" aria-label="Cerrar">
            ×
          </button>
        </header>

        <div className="grid min-h-0 flex-1 gap-6 overflow-y-auto px-6 py-3 sm:px-8 lg:grid-cols-[380px_1fr]">
          {/* Izquierda: cómo se ve */}
          <div className="flex flex-col gap-4">
            <div>
              <p className={label}>
                Portada <span className="font-normal">1460 × 752 px</span>
              </p>
              <div className="group relative aspect-[1460/752] overflow-hidden rounded-[22px] bg-black/[.06]">
                {cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cover} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="grid h-full place-items-center text-[14px] text-mute">Sin portada</span>
                )}
                {shownBadge && (
                  <span key={badge} className="cr-stamp absolute left-3 top-3 rounded-full px-3 py-1 text-[12px] font-bold shadow-lg" style={{ background: shownBadge.bg, color: shownBadge.fg }}>
                    {shownBadge.label}
                  </span>
                )}
                <div className={`absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/60 to-transparent p-3 pt-10 transition ${cover ? "opacity-0 group-hover:opacity-100" : ""}`}>
                  <UploadButton kind="public" label={cover ? "Cambiar" : "Subir portada"} onUploaded={(u) => setCover(u)} className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-ink shadow" />
                  {cover && (
                    <button type="button" onClick={() => setCover("")} className="rounded-full bg-black/50 px-4 py-2 text-[13px] font-semibold text-white backdrop-blur hover:bg-black/70">
                      Quitar
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="-mt-2 flex flex-wrap items-center gap-1">
              <span className="mr-1 text-[12px] font-medium text-mute">Etiqueta</span>
              {[["", "Ninguna"], ...Object.entries(BADGES).map(([k, b]) => [k, b.label])].map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setBadge(k)}
                  className={`rounded-full px-2 py-0.5 text-[12px] font-semibold transition ${badge === k ? "bg-ink text-white" : "bg-white hover:ring-1 hover:ring-black/15"}`}
                >
                  {l}
                </button>
              ))}
            </div>

            <div className="rounded-[22px] bg-white p-4">
              <p className={label}>Cromo del curso</p>
              <CardFields
                compact
                initial={{
                  name: course?.card_name,
                  ability: course?.card_ability,
                  image: course?.card_image,
                  focus: course?.card_focus,
                  rarity: course?.card_rarity,
                  active: course?.card_active,
                }}
                fallbackImage={cover}
                fallbackName={title || course?.title}
              />
            </div>
          </div>

          {/* Derecha: datos y opciones */}
          <div className="flex min-w-0 flex-col gap-3">
            <div>
              <p className={label}>
                Nombre del curso <span className="tabular-nums font-normal">{title.length} / 80</span>
              </p>
              <input name="title" required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus className={`${field} text-[17px] font-semibold`} />
            </div>
            <div>
              <p className={label}>
                Descripción <span className="tabular-nums font-normal">{desc.length} / 500</span>
              </p>
              <textarea name="description" rows={2} maxLength={500} value={desc} onChange={(e) => setDesc(e.target.value)} className={`${field} resize-none leading-relaxed`} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className={label}>Título formal · vista Clásica</p>
                <input name="formal_title" maxLength={200} defaultValue={course?.formal_title ?? ""} placeholder="Automático si lo dejas vacío" className={field} />
              </div>
              <div>
                <p className={label}>Fila en la vista Cine</p>
                <input name="shelf" maxLength={60} list="shelf-suggestions" defaultValue={course?.shelf ?? ""} placeholder="Automática si la dejas vacía" className={field} />
                <datalist id="shelf-suggestions">
                  {["El camino", "Herramientas de IA", "Google", "Negocio y ventas", "Directos y podcasts", "Vida y viajes"].map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <p className={label}>Quién puede entrar</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {ACCESS.map((a) => {
                  const on = access === a.v;
                  return (
                    <button
                      key={a.v}
                      type="button"
                      onClick={() => setAccess(a.v)}
                      aria-pressed={on}
                      className={`rounded-[16px] px-3 py-2.5 text-left transition ${on ? "bg-ink text-white shadow-[0_12px_30px_-14px_rgba(0,0,0,.6)]" : "bg-white text-ink hover:bg-white/70 hover:ring-1 hover:ring-black/10"}`}
                    >
                      <span className="mt-1 block text-[14px] font-semibold">{a.t}</span>
                      <span className={`block truncate text-[11.5px] ${on ? "text-white/60" : "text-mute"}`}>{a.d}</span>
                    </button>
                  );
                })}
              </div>
              {/* Ajuste del acceso elegido, en la misma línea */}
              <div className="mt-1.5 flex min-h-[38px] flex-wrap items-center gap-2 text-[14px]">
                {access === "level" && (
                  <>
                    <span className="text-mute">Se abre en el</span>
                    {[3, 5, 10, 15, 20, 30, 40, 50].map((n) => (
                      <button key={n} type="button" onClick={() => setLevel(n)} className={`h-9 rounded-full px-3 font-semibold transition ${level === n ? "bg-ink text-white" : "bg-white hover:ring-1 hover:ring-black/15"}`}>
                        {levelName(n)}
                      </button>
                    ))}
                  </>
                )}
                {access === "time" && (
                  <>
                    <span className="text-mute">Se abre a los</span>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={days}
                      onChange={(e) => setDays(Math.min(365, Math.max(1, Number(e.target.value) || 1)))}
                      className="h-9 w-16 rounded-full bg-white text-center font-semibold outline-none ring-1 ring-black/10 focus:ring-black/30"
                    />
                    <span className="text-mute">días de entrar en la comunidad</span>
                    {[3, 7, 14, 30].map((n) => (
                      <button key={n} type="button" onClick={() => setDays(n)} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${days === n ? "bg-ink text-white" : "bg-white hover:ring-1 hover:ring-black/15"}`}>
                        {n} d
                      </button>
                    ))}
                  </>
                )}
                {access === "after" && (
                  <>
                    <span className="text-mute">Se abre al terminar</span>
                    <select
                      value={after}
                      onChange={(e) => setAfter(e.target.value)}
                      className="h-9 min-w-0 max-w-[340px] flex-1 rounded-full bg-white px-3 font-semibold outline-none ring-1 ring-black/10 focus:ring-black/30"
                    >
                      <option value="">Elige un curso…</option>
                      {others
                        .filter((o) => o.id !== course?.id)
                        .map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.title}
                          </option>
                        ))}
                    </select>
                  </>
                )}
                {access === "date" && (
                  <>
                    <span className="text-mute" title="Los alumnos ven una cuenta atrás hasta el estreno">Se estrena el</span>
                    <input
                      type="datetime-local"
                      value={premiere}
                      onChange={(e) => setPremiere(e.target.value)}
                      className="h-9 rounded-full bg-white px-3 font-semibold outline-none ring-1 ring-black/10 focus:ring-black/30"
                    />
                    {[
                      ["Mañana", 1],
                      ["En 3 días", 3],
                      ["En 1 semana", 7],
                    ].map(([l, d]) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setPremiere(at18(d as number))}
                        className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${premiere === at18(d as number) ? "bg-ink text-white" : "bg-white hover:ring-1 hover:ring-black/15"}`}
                      >
                        {l}
                      </button>
                    ))}
                  </>
                )}
                {access === "open" && <span className="text-mute">Cualquier miembro lo ve y puede empezarlo ya.</span>}
                {access === "private" && <span className="text-mute">Los alumnos no lo ven en la lista. Útil mientras lo preparas.</span>}
              </div>
            </div>

            <div>
              <p className={label}>Opciones</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Switch on={sequential} onChange={setSequential} label="Lecciones en orden" hint="Hay que acabar una lección para abrir la siguiente" />
                <div className="rounded-[18px] bg-white px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold">Dificultad</span>
                    <span className="text-[12px] text-mute">
                      Al acabarlo: cromo + <Bola name="o-sobre" size={18} className="-my-1 align-middle" /> {reward.packs}
                      {bonus ? <> + <Coin /> {bonus}</> : ""}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {[{ id: 0, name: "Auto" }, ...DIFFICULTY].map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDifficulty(d.id)}
                        className={`rounded-full px-2.5 py-1 text-[13px] font-semibold transition ${difficulty === d.id ? "bg-ink text-white" : "bg-[#f5f5f7] hover:ring-1 hover:ring-black/15"}`}
                      >
                        {d.name}
                      </button>
                    ))}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    <span className="mr-0.5 inline-flex items-center gap-1 text-[12px] font-medium text-mute"><Coin /> Extra</span>
                    {[0, 25, 50, 100, 200].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setBonus(n)}
                        className={`rounded-full px-2 py-0.5 text-[12px] font-semibold transition ${bonus === n ? "bg-ink text-white" : "bg-[#f5f5f7] hover:ring-1 hover:ring-black/15"}`}
                      >
                        {n ? `+${n}` : "No"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Pie */}
        <footer className="flex shrink-0 items-center gap-3 border-t border-black/[.06] px-6 py-3 sm:px-8">
          {course?.id && (
            <Link href={`/classroom/${course.id}`} className="text-[14px] font-medium text-mute hover:text-ink">
              Abrir el curso ›
            </Link>
          )}
          {error && <p className="text-[14px] text-badge">{error}</p>}
          <span className="flex-1" />
          <button type="button" onClick={onClose} className="rounded-full px-5 py-2.5 text-[15px] font-medium text-mute hover:bg-black/[.05] hover:text-ink">
            Cancelar
          </button>
          <button disabled={pending} className="rounded-full bg-ink px-7 py-2.5 text-[15px] font-semibold text-white transition hover:scale-[1.03] disabled:opacity-60">
            {pending ? "Guardando…" : "Guardar"}
          </button>
        </footer>
      </form>
    </div>,
    document.body,
  );
}
