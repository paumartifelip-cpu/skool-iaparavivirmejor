// Aspecto de cada rareza de cromo (se usa en el servidor y en el navegador).
// La mayoría son normales, algunos de plata y pocos de oro. Aparte, el brillo holográfico
// (aprobar todos los tests del curso) puede tenerlo un cromo de cualquier rareza.
export const RARITY: Record<string, { label: string; gems: number; frame: string; text: string; glow: string; shine: boolean }> = {
  comun: {
    label: "Normal",
    gems: 1,
    frame: "linear-gradient(145deg,#f4f5f7,#d9dde2 50%,#eef0f3)",
    text: "#5b6570",
    glow: "rgba(150,160,170,.3)",
    shine: false,
  },
  plata: {
    label: "Plata",
    gems: 2,
    frame: "linear-gradient(135deg,#ffffff 0%,#c9ced6 18%,#f4f6f9 34%,#9aa3ae 52%,#eef1f5 68%,#8a939f 84%,#f7f8fa 100%)",
    text: "#5f6b78",
    glow: "rgba(150,165,185,.55)",
    shine: true,
  },
  oro: {
    label: "Oro",
    gems: 3,
    frame: "linear-gradient(135deg,#fff6c9 0%,#f7c843 18%,#fff1a8 32%,#d99a0e 50%,#ffe27a 66%,#b8790a 82%,#fff3b8 100%)",
    text: "#a86a07",
    glow: "rgba(242,181,36,.6)",
    shine: true,
  },
};
