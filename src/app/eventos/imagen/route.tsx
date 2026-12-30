import { ImageResponse } from "next/og";
import { spainDay, spainTime } from "@/lib/community/live-share";
import { OG_SIZE } from "@/lib/core/og";
import { evento } from "@/lib/eventos/datos";

/** La foto que enseña WhatsApp al pegar el enlace. */
export async function GET() {
  const e = await evento();
  if (!e) return new Response("No encontrado", { status: 404 });
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: "#ff6a1a", color: "white" }}>
        <div style={{ display: "flex", alignSelf: "flex-start", background: "white", color: "#14161f", fontSize: 34, fontWeight: 700, padding: "10px 28px", borderRadius: 999 }}>Clase en directo con Pau Martí</div>
        <div style={{ display: "flex", fontSize: 84, fontWeight: 700, lineHeight: 1.05 }}>{e.title.slice(0, 70)}</div>
        <div style={{ display: "flex", fontSize: 42 }}>{`${spainDay(e.start)}, ${spainTime(e.start)} (España)`}</div>
      </div>
    ),
    { ...OG_SIZE, headers: { "Cache-Control": "public, max-age=300" } },
  );
}
