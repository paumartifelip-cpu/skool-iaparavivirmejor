import { bloques } from "@/lib/mirar/datos";

/** Los títulos de lo que hay en un curso, para la muestra pública (sin vídeos ni textos). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return Response.json(await bloques((await params).id));
}
