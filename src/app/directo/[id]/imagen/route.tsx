import { ImageResponse } from "next/og";
import { getPublicEvent } from "@/lib/community/social";
import { OG_SIZE } from "@/lib/core/og";

/** La imagen que enseña WhatsApp al compartir una clase en directo que no tiene portada: su título sobre un degradado. */
export async function GET(_req: Request, ctx: RouteContext<"/directo/[id]/imagen">) {
  const ev = await getPublicEvent((await ctx.params).id);
  if (!ev) return new Response("No encontrado", { status: 404 });
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "linear-gradient(135deg,#cdeaff,#8ec5ff 55%,#5b8def)" }}>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, display: "flex", flexDirection: "column", padding: "120px 56px 48px", background: "linear-gradient(to top, rgba(0,0,0,.88), rgba(0,0,0,0))" }}>
          <div style={{ display: "flex", alignSelf: "flex-start", background: "#d70015", color: "white", fontSize: 28, fontWeight: 700, letterSpacing: 2, padding: "8px 20px", borderRadius: 999 }}>CLASE EN DIRECTO</div>
          <div style={{ display: "flex", color: "white", fontSize: 60, fontWeight: 700, lineHeight: 1.08, marginTop: 18 }}>{ev.title.slice(0, 90)}</div>
        </div>
      </div>
    ),
    { ...OG_SIZE, headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
