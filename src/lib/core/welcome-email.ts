import { planDia } from "@/lib/billing/trial";
import { MONDAY_CLASS } from "@/lib/courses/monday-class";

/**
 * El correo de bienvenida (Pau, 17-12-2026): imagen de la mascota, tres pasos para empezar y el botón para entrar.
 * Todo lo que dice pasa de verdad en la escuela (el curso «Empieza Aquí», la clase de los lunes y la app en el móvil).
 * Sin emojis ni imágenes de fondo: se ve igual en Gmail, Outlook y el correo del iPhone.
 */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function welcomeEmail(name: string, email: string, site: string, trialDays = 0, planUntil: string | null = null) {
  const plan = planUntil ? ` Tu plan de Skool también vale aquí: está pagado hasta el ${planDia(planUntil)}. Entra siempre con este mismo email y no perderás nada de lo que hagas.` : "";
  const first = name.trim().split(/\s+/)[0] || "";
  const hola = first && first !== "Alumno" ? `Hola, ${first}:` : "Hola:";
  const hour = `${String(MONDAY_CLASS.hour).padStart(2, "0")}:${String(MONDAY_CLASS.minute).padStart(2, "0")}`;
  const steps: [string, string][] = [
    ["Empieza por «Empieza Aquí»", "Es el primer curso: te enseña cómo funciona todo."],
    ["Los lunes, clase en directo", `A las ${hour} (hora de España), con Pau. La tienes en el Calendario.`],
    ["Llévala en el móvil", "Abre la escuela en tu móvil: te enseña cómo ponerla en tu pantalla, como una app."],
  ];
  const go = `${site}/inicio`;
  const img = `${site}/email/bienvenida.jpg`;
  const subject = "Ya estás dentro de IA para Vivir Mejor";
  const html = `<!doctype html><html lang="es"><body style="margin:0;padding:20px 12px;background:#eef4fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#14161f">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:22px;overflow:hidden;border:1px solid rgba(20,22,31,.08)">
    <a href="${esc(go)}" target="_blank" style="display:block"><img src="${esc(img)}" width="560" alt="La mascota de IA para Vivir Mejor te da la bienvenida" style="display:block;width:100%;height:auto;border:0"></a>
    <div style="padding:26px 26px 22px">
      <p style="margin:0 0 6px;font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#4a5163">IA para Vivir Mejor</p>
      <h1 style="margin:0 0 12px;font-size:26px;line-height:1.2;letter-spacing:-.02em">Te damos la bienvenida</h1>
      <p style="margin:0 0 6px;font-size:17px;line-height:1.5">${esc(hola)}</p>
      <p style="margin:0 0 20px;font-size:17px;line-height:1.5;color:#2b2f3a">Ya tienes tu cuenta en la escuela.${trialDays ? ` Tienes <b style="color:#14161f">${trialDays === 30 ? "1 mes" : trialDays === 1 ? "1 día" : `${trialDays} días`} gratis</b> para probarla.` : plan} Así empiezas:</p>
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">
        ${steps
          .map(
            ([t, d], i) => `<tr><td style="width:44px;vertical-align:top;padding:0 0 16px"><div style="width:34px;height:34px;border-radius:17px;background:#14161f;color:#ffffff;font-size:17px;font-weight:700;line-height:34px;text-align:center">${i + 1}</div></td>
          <td style="vertical-align:top;padding:4px 0 16px"><p style="margin:0;font-size:17px;font-weight:700;line-height:1.3">${esc(t)}</p><p style="margin:3px 0 0;font-size:16px;line-height:1.45;color:#4a5163">${esc(d)}</p></td></tr>`,
          )
          .join("")}
      </table>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:6px 0 10px;border-collapse:separate">
        <tr><td align="center" bgcolor="#cf5a2a" style="background:#cf5a2a;border-radius:30px">
          <a href="${esc(go)}" target="_blank" style="display:block;padding:16px 22px;color:#ffffff;text-decoration:none;font-weight:700;font-size:19px;line-height:1.2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">Entrar en la escuela &rarr;</a>
        </td></tr>
      </table>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#4a5163;text-align:center">O entra aquí: <a href="${esc(go)}" target="_blank" style="color:#b44a1e;font-weight:700">${esc(go.replace(/^https?:\/\//, ""))}</a></p>
      <p style="margin:0;font-size:15px;line-height:1.5;color:#4a5163">Para entrar: tu email <b style="color:#14161f">${esc(email)}</b> y la contraseña que elegiste. Si la olvidas, en la entrada pulsa «¿Has olvidado tu contraseña?».</p>
      <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid rgba(20,22,31,.08);font-size:14px;line-height:1.5;color:#4a5163">¿Dudas? Pregunta en la Comunidad de la escuela: te ayudamos.</p>
    </div>
  </div></body></html>`;
  const text = `${hola}\n\nYa tienes tu cuenta en IA para Vivir Mejor.${trialDays ? ` Tienes ${trialDays === 30 ? "1 mes" : trialDays === 1 ? "1 día" : `${trialDays} días`} gratis para probarla.` : plan} Así empiezas:\n\n${steps.map(([t, d], i) => `${i + 1}. ${t}: ${d}`).join("\n")}\n\nEntrar en la escuela: ${go}\n\nPara entrar: tu email ${email} y la contraseña que elegiste. Si la olvidas, pulsa «¿Has olvidado tu contraseña?».`;
  return { subject, title: "Te damos la bienvenida", body: "", ctaLabel: "Entrar en la escuela", ctaPath: "/inicio", service: true, html, text };
}
