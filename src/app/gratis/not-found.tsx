import Link from "next/link";

export default function GratisNotFound() {
  return (
    <main className="gr-main">
      <h1>Esta página no existe</h1>
      <p className="gr-lead">Puede que el enlace esté mal escrito.</p>
      <Link href="/" className="gr-go">Ver los cursos</Link>
    </main>
  );
}
