// Envío de correos por Gmail con una contraseña de aplicación (variables de entorno).
import nodemailer from 'nodemailer';

export async function enviar({ asunto, html, texto }, { remitente, destino }) {
  const { GMAIL_USUARIO, GMAIL_CONTRASENA_APP } = process.env;
  const faltan = Object.entries({ GMAIL_USUARIO, GMAIL_CONTRASENA_APP, destino })
    .filter(([, v]) => !v).map(([k]) => k);
  if (faltan.length) throw new Error(`Faltan variables de entorno: ${faltan.join(', ')}`);

  const transporte = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: GMAIL_USUARIO, pass: GMAIL_CONTRASENA_APP.replace(/\s/g, '') },
  });
  await transporte.sendMail({
    from: `${remitente} <${GMAIL_USUARIO}>`,
    // Admite varias direcciones separadas por comas.
    to: destino,
    subject: asunto,
    text: texto,
    html,
  });
}
