import { getUnlocked } from "@/lib/rewards/cards";
import { OG_SIZE, cardOgImage } from "@/lib/core/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Personaje de IA para Vivir Mejor";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const c = await getUnlocked((await params).id);
  if (!c || (c.course_id && !c.earned_at)) return new Response("No encontrado", { status: 404 });
  return cardOgImage(c, "certificado");
}
