import Link from "next/link";

/** Cabecera de cada pantalla del juego: volver, título grande y cómo funciona en 3 pasos. */
export default function GameScreen({
  eyebrow,
  title,
  steps,
  children,
}: {
  eyebrow: string;
  title: string;
  steps: [string, string][];
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-8">
      <Link href="/juego" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-1.5 text-[14px] font-medium text-white/85 backdrop-blur hover:bg-white/20">
        <span className="text-[18px] leading-none">‹</span> Juego
      </Link>
      <header>
        <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#5eb0ff]">{eyebrow}</p>
        <h1 className="mt-2 text-[40px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[52px]">{title}</h1>
        <ol className="mt-6 grid gap-3 sm:grid-cols-3">
          {steps.map(([t, d], i) => (
            <li key={t} className="flex gap-3 rounded-2xl bg-white/[.06] p-4 ring-1 ring-white/10 backdrop-blur">
              <span className="grid h-8 w-8 shrink-0 place-items-center game-cta rounded-full text-[15px] font-bold">{i + 1}</span>
              <span className="leading-snug">
                <b className="block text-[15px]">{t}</b>
                <span className="text-[14px] text-white/65">{d}</span>
              </span>
            </li>
          ))}
        </ol>
      </header>
      {children}
    </div>
  );
}
