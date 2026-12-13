import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/auth";
import { getCommunity } from "@/lib/courses/queries";
import { charImage, GAME_CHARACTERS } from "@/lib/game/vm-rules";
import ModeChooser from "./ModeChooser";

export const metadata: Metadata = { title: "¿Cómo quieres aprender?" };

const FEATURED = ["profe-sora", "don-dinero", "gol-azo"];

/** La primera vez que se entra: Aventura (con juego) o Master (solo estudio). Se puede cambiar luego desde la foto. */
export default async function EligePage() {
  await requireUser();
  const c = await getCommunity();
  const chars = FEATURED.map((slug) => GAME_CHARACTERS.find((g) => g.slug === slug))
    .filter((g): g is (typeof GAME_CHARACTERS)[number] => !!g)
    .map((g) => ({ src: charImage(g), name: g.name }));
  return <ModeChooser name={c.name} avatar={c.avatar} chars={chars} />;
}
