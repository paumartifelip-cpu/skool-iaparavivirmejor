// Estilos de las categorías de logros (servidor y navegador).
export const TIER: Record<"bronce" | "plata" | "oro" | "diamante", { ring: string; bg: string; label: string }> = {
  bronce: { ring: "#c98a4b", bg: "linear-gradient(145deg,#f6d9b8,#d9a36d)", label: "Bronce" },
  plata: { ring: "#9aa3ad", bg: "linear-gradient(145deg,#f1f4f7,#bcc4cc)", label: "Plata" },
  oro: { ring: "#e0a800", bg: "linear-gradient(145deg,#fff1b8,#f2c230)", label: "Oro" },
  diamante: { ring: "#6c5ce7", bg: "linear-gradient(145deg,#e4e0ff,#9f8cff)", label: "Diamante" },
};
