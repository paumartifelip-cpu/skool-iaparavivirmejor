import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AboutContent from "@/components/about/AboutContent";
import PublicShell from "@/components/layout/PublicShell";
import { getCurrentUser } from "@/lib/auth/auth";
import { getCommunity } from "@/lib/courses/queries";
import { excerpt } from "@/lib/core/text";

export async function generateMetadata(): Promise<Metadata> {
  const c = await getCommunity();
  const description = c.description || excerpt(c.about_html, 160);
  return { title: c.name, description, openGraph: { title: c.name, description, images: c.about_media?.startsWith("/media/public/") ? [c.about_media] : undefined } };
}

export default async function JoinPage() {
  if (await getCurrentUser()) redirect("/about");
  const c = await getCommunity();
  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl">
        <AboutContent
          c={c}
          action={
            <Link href="/login" className="rounded-full bg-ink text-white px-5 py-2.5 text-[15px] font-semibold hover:bg-ink/85">
              Entrar
            </Link>
          }
        />
      </div>
    </PublicShell>
  );
}
