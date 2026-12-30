import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cursos, isYouTube } from "@/lib/gratis/cursos";
import Lista from "../Lista";
import Portada from "../Portada";

type Props = { params: Promise<{ curso: string }> };
const find = async (p: Props["params"]) => {
  const { curso } = await p;
  const all = await cursos();
  return all && (all.find((c) => c.slug === curso) ?? notFound());
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await find(params);
  return c ? { title: c.title, description: c.lead } : {};
}

export default async function GratisCurso({ params }: Props) {
  const c = await find(params);
  if (!c) return null;
  return (
    <main className="gr-main">
      <Link href="/" className="gr-back">‹ Todos los cursos</Link>
      <Lista main slug={c.slug} title={c.title} lead={c.lead} cover={<Portada title={c.title} cover={c.cover} />} titles={c.lessons.map((l) => l.title)} videos={c.lessons.map((l) => (isYouTube(l.video) ? l.video! : null))} />
    </main>
  );
}
