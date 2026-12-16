import type { NextRequest } from "next/server";
import { canEnter, SESSION_COOKIE, userFromToken } from "@/lib/auth/auth";
import { cached } from "@/lib/core/memo";
import { isStudyMode } from "@/lib/courses/view";
import { searchInside, searchItems } from "@/lib/search/data";

/**
 * Lo que usa el buscador mientras escribes. Sin `q`: la lista de todo lo que se puede encontrar por su nombre (se pide una
 * vez y las sugerencias salen al instante en el navegador). Con `q`: lo que aparece dentro del texto de las clases.
 */
export async function GET(req: NextRequest) {
  const user = await userFromToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!user || !canEnter(user)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const who = { isAdmin: user.role === "admin", master: await isStudyMode() };
  const headers = { "Cache-Control": "private, no-store" };
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  if (!q) return Response.json(await searchItems(who), { headers });
  const hits = await cached(`dentro:${who.isAdmin}:${who.master}:${q.toLowerCase()}`, 60_000, () => searchInside(who, q, 5), ["courses", "lessons", "posts"]);
  return Response.json(hits, { headers });
}
