import type { IconId } from "@/lib/game/conquest-themes";

/**
 * Dibujos de línea (cuadro de 100 × 100) para la celebración de cada país.
 * Cada dibujo es una lista de trazos: la animación los va «dibujando» uno detrás de otro.
 */
const circ = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;
const rays = (cx: number, cy: number, r0: number, r1: number, n: number, from = 0, to = 360) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((from + ((to - from) * i) / (to === 360 ? n : n - 1)) * Math.PI) / 180;
    return `M${(cx + Math.cos(a) * r0).toFixed(1)} ${(cy + Math.sin(a) * r0).toFixed(1)}L${(cx + Math.cos(a) * r1).toFixed(1)} ${(cy + Math.sin(a) * r1).toFixed(1)}`;
  });
const star = (cx: number, cy: number, r: number, ri: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rr = i % 2 ? ri : r;
    return `${i ? "L" : "M"}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
  }).join("") + "Z";
const sea = (y: number, x0 = 8, n = 4, w = 21) => `M${x0} ${y}` + Array.from({ length: n }, () => `q${w / 2} -7 ${w} 0`).join("");
const arches = (y: number, xs: number[], w: number, h: number) => xs.map((x) => `M${x} ${y}V${y - h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y}`);

export const ICONS: Record<IconId, string[]> = {
  sun: [circ(50, 50, 16), ...rays(50, 50, 24, 36, 8)],
  risingSun: ["M8 72H92", "M26 72A24 24 0 0 1 74 72", ...rays(50, 72, 31, 44, 7, 195, 345)],
  torii: ["M10 24Q50 12 90 24", "M15 31Q50 21 85 31", "M22 44H78", "M32 29V90", "M68 29V90", "M50 31V44"],
  fuji: ["M6 84L38 32Q50 24 62 32L94 84Z", "M31 44L39 50L45 44L51 51L57 44L63 50L69 44"],
  mountains: ["M6 82L34 40L50 62L64 34L94 82Z", "M57 45L64 34L71 45", "M27 51L34 40L41 51"],
  eiffel: ["M30 90Q44 62 46 30", "M70 90Q56 62 54 30", "M46 30L50 8L54 30", "M34 72H66", "M40 52H60", "M38 90Q50 74 62 90"],
  colosseum: ["M12 30H88V84H12Z", "M12 57H88", ...arches(57, [17, 32, 47, 62, 77], 8, 18), ...arches(84, [17, 32, 47, 62, 77], 8, 18)],
  pisa: ["M40 90L48 18H64L58 90Z", "M47 30H63", "M46 42H62", "M44 54H60", "M43 66H59", "M41 78H58", "M49 18L51 8H62L63 18"],
  stepPyramid: ["M8 88L16 74H84L92 88Z", "M20 74L27 60H73L80 74", "M31 60L37 46H63L69 60", "M42 46V34H58V46", "M45 88L47 46", "M55 88L53 46"],
  cactus: ["M44 88V24Q50 14 56 24V88", "M44 62H34Q28 62 28 56V42Q31 37 34 42V54H44", "M56 50H66Q72 50 72 44V32Q69 27 66 32V42H56", "M22 88H78"],
  pyramids: ["M4 84L36 34L68 84Z", "M36 34L44 84", "M52 84L74 50L96 84", "M74 50L78 84"],
  palm: ["M50 92Q45 66 54 36", "M54 36Q36 22 18 34", "M54 36Q42 16 28 12", "M54 36Q66 16 82 16", "M54 36Q76 28 86 44", "M54 36Q60 52 50 60", "M26 92Q50 84 74 92"],
  waves: [sea(36, 8), sea(56, 8), sea(76, 8)],
  guitar: ["M50 90C30 90 26 74 36 66C28 58 36 46 46 48H54C64 46 72 58 64 66C74 74 70 90 50 90Z", circ(50, 68, 6), "M46 48V16", "M54 48V16", "M43 16H57V6H43Z", "M42 82H58"],
  fan: ["M50 88L12 46A50 50 0 0 1 88 46Z", ...rays(50, 88, 8, 50, 7, 228, 312), "M24 58A36 36 0 0 1 76 58"],
  obelisk: ["M42 90L45 24L50 10L55 24L58 90", "M28 90H72", "M48 30H52", "M45 24H55"],
  mate: ["M30 40Q28 82 50 86Q72 82 70 40Z", "M28 40H72", "M57 44L72 8", "M68 8H77", "M36 58Q50 64 64 58"],
  coffee: ["M24 46H72V62Q72 84 48 84Q24 84 24 62Z", "M72 52Q86 52 86 62Q86 72 72 70", "M14 90H82", "M40 38Q34 30 40 22Q46 14 40 6", "M56 38Q50 30 56 22Q62 14 56 6"],
  moai: ["M34 90V40Q34 14 54 14Q66 14 66 30L72 44L64 48L66 60Q66 70 58 72V90", "M48 36H66", "M52 44H60", "M58 64H66", "M28 90H72"],
  star: [star(50, 52, 38, 16)],
  redeemer: ["M4 92Q28 66 50 72Q72 66 96 92", circ(50, 22, 5), "M16 34H84", "M45 31L41 72H59L55 31", "M50 40V70"],
  skyline: ["M4 90H96", "M8 90V58H22V90", "M22 90V38H36V90", "M36 90V50H48V90", "M48 90V22L54 10L60 22V90", "M60 90V42H74V90", "M74 90V62H90V90", "M54 10V4"],
  mapleLeaf: ["M50 8L56 24L64 20L62 40L76 28L80 36L92 34L86 48L94 52L72 66L76 74L54 70V92H46V70L24 74L28 66L6 52L14 48L8 34L20 36L24 28L38 40L36 20L44 24Z"],
  bigBen: ["M38 90V30H62V90", circ(50, 42, 8), "M50 42V36", "M50 42L54 45", "M35 30L50 8L65 30", "M38 58H62", "M38 72H62", "M30 90H70"],
  windmill: ["M38 90L42 48H58L62 90Z", "M40 48Q50 38 60 48", "M47 90V80H53V90", "M50 42L22 14", "M50 42L78 14", "M50 42L80 72", "M50 42L20 72", "M24 22L30 16", "M70 16L76 22"],
  tulip: ["M50 90V52", "M50 76Q34 72 30 56Q46 58 50 70", "M50 80Q64 74 70 62Q56 62 50 72", "M36 28L43 40L50 30L57 40L64 28Q67 52 50 52Q33 52 36 28Z"],
  columns: ["M12 30L50 12L88 30Z", "M12 30V36H88V30", "M20 36V80", "M35 36V80", "M50 36V80", "M65 36V80", "M80 36V80", "M10 80H90V88H10Z"],
  caravel: ["M12 64H88L76 80H24Z", "M38 64V16", "M62 64V24", "M38 22Q56 34 38 58", "M62 28Q78 40 62 58", "M38 16L47 19L38 22", sea(90, 8, 4, 21)],
  tajMahal: ["M34 46Q34 22 50 14Q66 22 66 46Z", "M50 14V5", "M26 90V46H74V90", "M43 90V70Q50 61 57 70V90", "M14 90V36", "M20 90V36", "M80 90V36", "M86 90V36", "M14 36Q17 27 20 36", "M80 36Q83 27 86 36"],
  pagoda: ["M50 26V10", "M20 34Q50 24 80 34L70 38H30Z", "M14 56Q50 46 86 56L76 60H24Z", "M8 78Q50 68 92 78L82 82H18Z", "M34 38V54", "M66 38V54", "M30 60V76", "M70 60V76", "M24 82V92", "M76 82V92"],
  greatWall: ["M4 72Q28 52 50 62T96 48", "M4 84Q28 64 50 74T96 60", "M42 60V38H58V58", "M42 38V33H46V38", "M50 38V33H54V38", "M58 38V33"],
  operaHouse: ["M14 80Q22 44 44 36Q40 60 44 80", "M36 80Q46 40 70 30Q62 60 66 80", "M60 80Q70 52 88 46Q84 66 86 80", "M6 80H94", sea(90, 6, 4, 22)],
  onionDome: ["M50 8V16", "M50 16Q30 32 38 48H62Q70 32 50 16Z", "M40 48V64H60V48", "M26 40Q16 50 21 62H31Q36 50 26 40Z", "M74 40Q64 50 69 62H79Q84 50 74 40Z", "M14 90V64H86V90", "M44 90V78Q50 72 56 78V90"],
  crescent: ["M58 16A35 35 0 1 0 58 84A28 28 0 1 1 58 16Z", star(74, 50, 11, 4.5)],
  archway: ["M20 90V44Q20 12 50 12Q80 12 80 44V90", "M32 90V60Q22 42 34 32Q50 20 66 32Q78 42 68 60V90", "M12 90H88", "M50 12V20"],
  volcano: ["M6 88L36 40H64L94 88Z", "M44 32Q36 22 46 14Q52 6 60 12Q72 10 70 22", "M44 40L48 54L52 46L56 58L60 40"],
  ship: ["M8 62H92L80 80H20Z", "M28 62V48H64V62", "M36 48V38H54V48", "M60 48V28H70V62", sea(90, 6, 4, 22)],
  waterfall: ["M6 90V30H42", "M58 30H94V90", "M42 30Q50 32 50 44V82", "M45 34V84", "M55 42V84", "M36 88Q50 78 64 88"],
  lighthouse: ["M38 90L42 36H58L62 90Z", "M40 36V26H60V36", "M37 26L50 15L63 26", "M40 56H60", "M39 72H61", "M64 28L92 20", "M64 32L92 42", "M36 28L8 20", "M36 32L8 42", "M28 90H72"],
  compass: [circ(50, 50, 38), circ(50, 50, 29), "M50 22L58 50L50 78L42 50Z", "M42 50H58", "M50 8V14", "M50 86V92", "M8 50H14", "M86 50H92"],
  football: [circ(50, 50, 36), "M50 38L61 46L57 59H43L39 46Z", "M50 38V20", "M61 46L78 40", "M57 59L68 74", "M43 59L32 74", "M39 46L22 40"],
  lotus: ["M50 80Q36 56 50 30Q64 56 50 80Z", "M50 80Q24 72 16 48Q40 50 50 80", "M50 80Q76 72 84 48Q60 50 50 80", "M14 88H86"],
};

/** Pin grande para los países sin contorno en el mapa (islas muy pequeñas). */
export const PIN = "M100 24C70 24 48 46 48 76C48 116 100 176 100 176C100 176 152 116 152 76C152 46 130 24 100 24Z";
