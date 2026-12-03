import Link from "next/link";

export const metadata = { title: "No encontrado" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-[520px] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="text-5xl" aria-hidden>
        🔍
      </div>
      <h1 className="text-2xl font-bold">Esta página no existe</h1>
      <p className="text-ink-2">Puede que el enlace esté mal escrito o que el contenido ya no esté disponible para ti.</p>
      <Link href="/community" className="rounded-full bg-ink text-white px-5 py-2.5 text-sm font-semibold">
        Ir al inicio
      </Link>
    </main>
  );
}
