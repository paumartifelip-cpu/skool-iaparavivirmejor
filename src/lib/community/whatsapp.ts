/**
 * Enlace que abre WhatsApp con el texto ya escrito. Va sin emojis: al pasar de la web a la app de WhatsApp
 * a veces se rompen y salen como «�» (le pasó a Pau con la invitación).
 */
export function whatsappLink(text: string, phone = ""): string {
  const clean = text
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\u{1F3FB}-\u{1F3FF}‍️⃣]/gu, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +(?=\n|$)/g, "")
    .trim();
  return `https://wa.me/${phone}?text=${encodeURIComponent(clean)}`;
}
