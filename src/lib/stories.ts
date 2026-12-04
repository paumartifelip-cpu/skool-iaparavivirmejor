import "server-only";
import { db } from "./db";
import { cached } from "./memo";
import { excerpt, firstThumb } from "./text";
import { countryById } from "./world";
import { gangColor } from "./world-rules";
import { lastWeekStar } from "./weekly";

/**
 * Historias de la comunidad (como en Instagram): círculos arriba que se abren a pantalla completa.
 * - «La escuela»: noticias automáticas (alumno de la semana, conquistas, ascensos, gente nueva).
 * - Una por persona que ha publicado estos días, con sus publicaciones.
 * Solo dura lo de los últimos días: así siempre hay algo nuevo que mirar.
 */

export type Slide = {
  id: string; // para recordar si ya la has visto
  kicker: string; // texto pequeño de arriba
  title: string;
  text?: string;
  image?: string | null;
  emoji?: string;
  bg: string; // fondo cuando no hay imagen
  href?: string;
  cta?: string;
  at: string;
};

export type Story = { id: string; name: string; avatar: string | null; emoji?: string; slides: Slide[] };

const DAYS = 3;
const BG = [
  "linear-gradient(150deg,#0a84ff,#5e2bff)",
  "linear-gradient(150deg,#ff2d95,#ff9f0a)",
  "linear-gradient(150deg,#30d158,#0a84ff)",
  "linear-gradient(150deg,#bf5af2,#ff375f)",
  "linear-gradient(150deg,#ff9f0a,#ff375f)",
  "linear-gradient(150deg,#64d2ff,#5e5ce6)",
];
const bgFor = (s: string) => BG[[...s].reduce((n, c) => n + c.charCodeAt(0), 0) % BG.length];
const flag = (id: string) => String.fromCodePoint(...[...id].map((c) => 0x1f1a5 + c.charCodeAt(0)));

function schoolNews(): Slide[] {
  const out: Slide[] = [];
  const star = lastWeekStar();
  if (star) {
    out.push({
      id: `star:${star.week}`,
      kicker: "⭐ Alumno de la semana",
      title: star.name,
      text: `Fue quien más aprendió la semana pasada: ${star.coins} monedas. Lleva la carta especial toda esta semana.`,
      image: star.avatar,
      bg: "radial-gradient(circle at 50% 30%,#5a4a1a,#0d0d0d 75%)",
      href: `/members/${star.user_id}`,
      cta: "Ver su perfil",
      at: "", // siempre la primera
    });
  }

  const conquests = db
    .prepare(
      `SELECT w.id, w.country, w.at, w.price, g.id AS gang_id, g.name, g.emoji, f.name AS from_name, f.emoji AS from_emoji
       FROM world_log w JOIN gangs g ON g.id = w.gang_id LEFT JOIN gangs f ON f.id = w.from_gang
       WHERE w.at >= datetime('now', ?) ORDER BY w.at DESC LIMIT 6`,
    )
    .all(`-${DAYS} days`) as { id: number; country: string; at: string; price: number; gang_id: string; name: string; emoji: string; from_name: string | null; from_emoji: string | null }[];
  for (const c of conquests) {
    const country = countryById(c.country)?.name ?? c.country;
    out.push({
      id: `world:${c.id}`,
      kicker: c.from_name ? "⚔️ Conquista" : "🌍 Nuevo territorio",
      title: `${c.emoji} ${c.name} ${c.from_name ? "le quita" : "conquista"} ${country}`,
      text: c.from_name ? `Se lo quitan a ${c.from_emoji} ${c.from_name} por ${c.price} monedas. Tienen 48 h para vengarse.` : `Por ${c.price} monedas del tesoro de la pandilla.`,
      emoji: flag(c.country),
      bg: `radial-gradient(circle at 50% 35%,${gangColor(c.gang_id)},#06122e 80%)`,
      href: "/juego/mundo",
      cta: "Ver el mapa",
      at: c.at,
    });
  }

  const ups = db
    .prepare(
      `SELECT l.user_id, l.week, l.to_div, u.name, u.avatar, dw.at FROM division_log l JOIN users u ON u.id = l.user_id
       JOIN division_weeks dw ON dw.week = l.week
       WHERE l.to_div < l.from_div AND dw.at >= datetime('now', ?) ORDER BY l.to_div LIMIT 5`,
    )
    .all(`-${DAYS} days`) as { user_id: string; week: string; to_div: number; name: string; avatar: string | null; at: string }[];
  for (const u of ups)
    out.push({
      id: `div:${u.week}:${u.user_id}`,
      kicker: "⬆️ Ascenso",
      title: `${u.name} sube a la División ${u.to_div}`,
      text: "Fue de lo mejor de su división la semana pasada.",
      image: u.avatar,
      bg: "linear-gradient(150deg,#34c759,#0b3d2a)",
      href: "/juego/division",
      cta: "Ver divisiones",
      at: u.at,
    });

  const fresh = db
    .prepare("SELECT id, name, avatar, created_at FROM users WHERE role <> 'admin' AND created_at >= datetime('now', ?) ORDER BY created_at DESC LIMIT 5")
    .all(`-${DAYS} days`) as { id: string; name: string; avatar: string | null; created_at: string }[];
  for (const u of fresh)
    out.push({
      id: `new:${u.id}`,
      kicker: "👋 Nuevo en la escuela",
      title: `Bienvenido, ${u.name.split(" ")[0]}`,
      text: "Pásate por su perfil y dale la bienvenida.",
      image: u.avatar,
      bg: bgFor(u.id),
      href: `/members/${u.id}`,
      cta: "Saludar",
      at: u.created_at,
    });

  return out.sort((a, b) => a.at.localeCompare(b.at)); // de la más antigua a la más nueva, como en Instagram
}

function peopleStories(): Story[] {
  const posts = db
    .prepare(
      `SELECT p.id, p.title, p.body, p.created_at, u.id AS user_id, u.name, u.avatar, c.name AS cat, c.emoji AS cat_emoji
       FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.created_at >= datetime('now', ?) ORDER BY p.created_at DESC LIMIT 60`,
    )
    .all(`-${DAYS} days`) as { id: string; title: string; body: string; created_at: string; user_id: string; name: string; avatar: string | null; cat: string | null; cat_emoji: string | null }[];
  const by = new Map<string, Story>();
  for (const p of posts) {
    const s = by.get(p.user_id) ?? { id: `u:${p.user_id}`, name: p.name, avatar: p.avatar, slides: [] };
    if (s.slides.length < 5)
      s.slides.unshift({
        id: `post:${p.id}`,
        kicker: p.cat ? `${p.cat_emoji ?? "💬"} ${p.cat}` : "💬 Publicación",
        title: p.title,
        text: excerpt(p.body, 160) || undefined,
        image: firstThumb(p.body),
        bg: bgFor(p.id),
        href: `/community/${p.id}`,
        cta: "Leer y comentar",
        at: p.created_at,
      });
    by.set(p.user_id, s);
  }
  return [...by.values()];
}

/** Todas las historias, la de la escuela primero. Se guarda unos segundos. */
export function stories(): Story[] {
  return cached("stories", 30_000, () => {
    const news = schoolNews();
    const list: Story[] = [];
    if (news.length) list.push({ id: "escuela", name: "La escuela", avatar: null, emoji: "📣", slides: news });
    return [...list, ...peopleStories()];
  });
}
