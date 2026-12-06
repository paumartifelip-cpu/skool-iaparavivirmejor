/** Etiquetas que se pueden poner en la portada de un curso. Sirve en el servidor y en el navegador. */
export const BADGES = {
  nuevo: { label: "Nuevo", emoji: "🆕", bg: "#0071e3", fg: "#fff" },
  popular: { label: "Popular", emoji: "🔥", bg: "#ff453a", fg: "#fff" },
  top: { label: "Recomendado", emoji: "⭐", bg: "#ffd60a", fg: "#3d2c00" },
  regalo: { label: "Regalo", emoji: "🎁", bg: "#bf5af2", fg: "#fff" },
  ultimos: { label: "Últimos días", emoji: "⏰", bg: "#1d1d1f", fg: "#fff" },
  actualizado: { label: "Actualizado", emoji: "✨", bg: "#30d158", fg: "#fff" },
} as const;
export type BadgeId = keyof typeof BADGES;
export const badgeOf = (b: string | null | undefined) => (b && b in BADGES ? BADGES[b as BadgeId] : null);
