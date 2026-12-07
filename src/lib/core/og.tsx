import "server-only";
import { ImageResponse } from "next/og";
import { formalTitle } from "@/lib/core/text";
import { readBytes, readPublic, safeKey } from "@/lib/core/files";
import type { UnlockedCard } from "@/lib/rewards/cards";
import { getCommunity } from "@/lib/courses/queries";

export const OG_SIZE = { width: 1200, height: 630 };

const FRAME: Record<string, string> = {
  comun: "linear-gradient(145deg,#f4f5f7,#d9dde2)",
  plata: "linear-gradient(145deg,#ffffff,#9aa3ae 50%,#eef1f5)",
  oro: "linear-gradient(145deg,#fff2b0,#f2b524 40%,#d98a12)",
};
const LABEL: Record<string, string> = { comun: "Normal", plata: "Plata", oro: "Oro" };

/** Lee una imagen local (portada o subida pública) como data URL para la imagen social. */
async function dataUrl(src: string | null): Promise<string | null> {
  if (!src) return null;
  let buf: Uint8Array | null = null;
  // Las fotos de la web van en WebP (pesan la mitad), pero la imagen para redes no lo admite: se usa el JPG gemelo.
  if (src.startsWith("/seed/")) src = src.replace(/\.webp$/i, ".jpg");
  if (src.startsWith("/seed/")) buf = await readPublic(src);
  else if (src.startsWith("/media/public/")) {
    const key = safeKey(src.slice("/media/".length).split("/"));
    if (key) buf = await readBytes(key).catch(() => null);
  }
  if (!buf) return null;
  const ext = (/\.[a-z0-9]+$/i.exec(src)?.[0] ?? "").toLowerCase();
  const type = ext === ".png" ? "image/png" : ext === ".gif" ? "image/gif" : "image/jpeg";
  return `data:${type};base64,${Buffer.from(buf).toString("base64")}`;
}

/** Imagen 1200×630 con el cromo y un titular, para compartir en redes. */
export async function cardOgImage(c: UnlockedCard, kind: "cromo" | "certificado") {
  const img = await dataUrl(c.image);
  const community = await getCommunity();
  const headline =
    kind === "certificado" ? `${c.user_name} ha completado «${formalTitle(c.course_title ?? c.name)}»` : `${c.user_name} ha conseguido el personaje «${c.name}»`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", background: "linear-gradient(120deg,#fff7da,#ffffff 50%,#f1e9ff)", padding: 60, gap: 60 }}>
        <div style={{ display: "flex", width: 340, height: 476, borderRadius: 28, padding: 10, background: FRAME[c.rarity] ?? FRAME.comun, boxShadow: "0 20px 50px rgba(0,0,0,.18)" }}>
          <div style={{ display: "flex", width: "100%", height: "100%", borderRadius: 20, overflow: "hidden", background: "#111", position: "relative" }}>
            {img && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={img} alt="" width={320} height={456} style={{ objectFit: "cover", objectPosition: `${c.focus}% 35%`, width: "100%", height: "100%" }} />
            )}
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, display: "flex", flexDirection: "column", padding: "60px 20px 20px", background: "linear-gradient(to top, rgba(0,0,0,.9), rgba(0,0,0,0))" }}>
              <div style={{ color: "white", fontSize: 30, fontWeight: 700, lineHeight: 1.1 }}>{c.name}</div>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ display: "flex", fontSize: 24, color: "#b8740b", fontWeight: 700, letterSpacing: 3 }}>
            {kind === "certificado" ? "🎓 CERTIFICADO" : `🎴 CROMO ${(LABEL[c.rarity] ?? "").toUpperCase()}`}
          </div>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 700, color: "#202124", lineHeight: 1.1, marginTop: 18 }}>{headline}</div>
          <div style={{ display: "flex", fontSize: 28, color: "#434446", marginTop: 26 }}>{community.name}</div>
        </div>
      </div>
    ),
    OG_SIZE
  );
}
