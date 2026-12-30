import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isKey, KEY_COOKIE } from "@/lib/gratis/cursos";

/** La llave de Pau: abre la web gratuita en su navegador antes de que sea pública. */
export async function GET(_: Request, { params }: { params: Promise<{ llave: string }> }) {
  const { llave } = await params;
  if (await isKey(llave)) (await cookies()).set(KEY_COOKIE, llave, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 60 });
  redirect("/");
}
