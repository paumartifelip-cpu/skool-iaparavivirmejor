/**
 * El correo de invitación (Pau, 17-12-2026): lo manda Pau desde «Enlaces de invitación» a quien quiera invitar.
 * Mismo aspecto que el de bienvenida (la mascota arriba y un botón grande que funciona también en el móvil).
 * Lleva el mismo enlace que se pasa por WhatsApp: al tocarlo se crea la cuenta y entra.
 */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function inviteEmail(url: string, site: string, trialDays = 0) {
  const gift = trialDays ? (trialDays === 30 ? "1 mes gratis" : `${trialDays} días gratis`) : "";
  const subject = gift ? `Te invito a probar ${gift} IA para Vivir Mejor` : "Te han invitado a IA para Vivir Mejor";
  const title = "¡Te han invitado!";
  const lead = gift
    ? `Pau te invita a probar <b style="color:#14161f">${gift}</b> la escuela IA para Vivir Mejor: cursos para aprender a usar la IA paso a paso, clases en directo y comunidad. No hace falta tarjeta.`
    : "Pau te invita a la escuela IA para Vivir Mejor: cursos para aprender a usar la IA paso a paso, clases en directo y comunidad.";
  const img = `${site}/email/bienvenida.jpg`;
  const html = `<!doctype html><html lang="es"><body style="margin:0;padding:20px 12px;background:#eef4fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#14161f">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:22px;overflow:hidden;border:1px solid rgba(20,22,31,.08)">
    <a href="${esc(url)}" target="_blank" style="display:block"><img src="${esc(img)}" width="560" alt="La mascota de IA para Vivir Mejor te saluda" style="display:block;width:100%;height:auto;border:0"></a>
    <div style="padding:26px 26px 22px">
      <p style="margin:0 0 6px;font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#4a5163">IA para Vivir Mejor</p>
      <h1 style="margin:0 0 12px;font-size:26px;line-height:1.2;letter-spacing:-.02em">${title}</h1>
      <p style="margin:0 0 20px;font-size:17px;line-height:1.5;color:#2b2f3a">${lead}</p>
      <p style="margin:0 0 16px;font-size:17px;line-height:1.5;color:#2b2f3a">Toca el botón, crea tu cuenta y entra:</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:6px 0 10px;border-collapse:separate">
        <tr><td align="center" bgcolor="#cf5a2a" style="background:#cf5a2a;border-radius:30px">
          <a href="${esc(url)}" target="_blank" style="display:block;padding:16px 22px;color:#ffffff;text-decoration:none;font-weight:700;font-size:19px;line-height:1.2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">Aceptar la invitación &rarr;</a>
        </td></tr>
      </table>
      <p style="margin:0 0 6px;font-size:14px;line-height:1.5;color:#4a5163;text-align:center">O abre este enlace: <a href="${esc(url)}" target="_blank" style="color:#b44a1e;font-weight:700;word-break:break-all">${esc(url.replace(/^https?:\/\//, ""))}</a></p>
      <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid rgba(20,22,31,.08);font-size:14px;line-height:1.5;color:#4a5163">Si no conoces a Pau o no esperabas este correo, no hagas nada: sin tocar el botón no se crea ninguna cuenta.</p>
    </div>
  </div></body></html>`;
  const text = `${title}\n\n${lead.replace(/<[^>]+>/g, "")}\n\nToca el enlace, crea tu cuenta y entra:\n${url}\n\nSi no esperabas este correo, no hagas nada: sin abrir el enlace no se crea ninguna cuenta.`;
  return { subject, title, body: "", ctaLabel: "Aceptar la invitación", ctaPath: url, service: true, html, text };
}
