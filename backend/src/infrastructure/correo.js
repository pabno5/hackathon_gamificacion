/**
 * Envío de correo saliente por SMTP (nodemailer).
 *
 * Se activa con AVISOS_CORREO=true y las variables SMTP_HOST, SMTP_PORT,
 * SMTP_USER, SMTP_PASSWORD y SMTP_FROM (las mismas que usa Keycloak). Si falta
 * algo, enviar() es un no-op que devuelve false: la aplicación sigue igual.
 */
const nodemailer = require('nodemailer');

let transporte = null;
let inicializado = false;

function configurado(env = process.env) {
  return env.AVISOS_CORREO === 'true'
    && !!env.SMTP_HOST && !!env.SMTP_USER && !!env.SMTP_PASSWORD && !!env.SMTP_FROM;
}

function iniciar() {
  if (inicializado) return transporte;
  inicializado = true;
  if (!configurado()) {
    console.log('[Correo] avisos por correo desactivados (AVISOS_CORREO o SMTP sin configurar)');
    return null;
  }
  const puerto = Number(process.env.SMTP_PORT || 587);
  transporte = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: puerto,
    secure: puerto === 465, // 587 usa STARTTLS
    requireTLS: puerto !== 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
  console.log('[Correo] avisos por correo activos');
  return transporte;
}

/** Oculta el correo en los registros: "pa***@gmail.com". */
function enmascarar(correo) {
  const [usuario, dominio] = String(correo).split('@');
  if (!dominio) return '***';
  return `${usuario.slice(0, 2)}***@${dominio}`;
}

/** Envía un mensaje { to, subject, text, html }. Devuelve true si salió. */
async function enviar(mensaje) {
  const t = iniciar();
  if (!t) return false;
  await t.sendMail({
    from: `"Clínica Cárdenas Visión" <${process.env.SMTP_FROM}>`,
    ...mensaje,
  });
  return true;
}

module.exports = { enviar, enmascarar, configurado };
