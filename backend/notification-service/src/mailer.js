// Envío de correo por SMTP (integración con servicio externo de notificaciones).
// En Docker apunta a MailHog (bandeja de pruebas en http://localhost:8025);
// en producción bastaría con configurar SMTP_HOST/SMTP_USER/SMTP_PASS de un proveedor real.
const nodemailer = require('nodemailer')

const transporter = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT, 10) || 1025,
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
  : null

const FROM = process.env.MAIL_FROM || 'NEXO MARKET <no-reply@nexo.market>'

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const money = (n) => `$${Number(n).toFixed(2)}`

function plantillaConfirmacion(ev) {
  const filas = (ev.productos || [])
    .map((p) => `<tr><td>${esc(p.nombre)}</td><td align="center">${p.cantidad}</td><td align="right">${money(p.precio_unitario * p.cantidad)}</td></tr>`)
    .join('')
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#12344a">
    <h2 style="margin-bottom:4px">¡Gracias por tu compra!</h2>
    <p>Tu pedido <b>#${esc(ev.id_orden)}</b> fue pagado y ya lo estamos preparando.</p>
    <table width="100%" cellpadding="6" style="border-collapse:collapse;border-top:1px solid #ddd">
      <tr style="background:#f4f1ea"><th align="left">Producto</th><th>Cant.</th><th align="right">Subtotal</th></tr>
      ${filas}
      <tr style="border-top:1px solid #ddd"><td colspan="2"><b>Total</b></td><td align="right"><b>${money(ev.total)} ${esc(ev.moneda || 'USD')}</b></td></tr>
    </table>
    <p style="font-size:13px;color:#555">Código de autorización: ${esc(ev.codigo_autorizacion || '—')}<br/>
    ¿Dudas? Escríbele a NEXI, nuestro asistente virtual, desde la tienda.</p>
  </div>`
  const texto = `Tu pedido #${ev.id_orden} por ${money(ev.total)} ${ev.moneda || 'USD'} fue pagado. Productos: ${(ev.productos || [])
    .map((p) => `${p.nombre} x${p.cantidad}`)
    .join(', ')}. Autorización: ${ev.codigo_autorizacion || '—'}.`
  return { asunto: `Confirmación de compra: pedido #${ev.id_orden}`, html, texto }
}

async function enviar({ para, asunto, html, texto }) {
  if (!transporter) {
    console.log(`📧 [mailer] (sin SMTP configurado) Para: ${para} | ${asunto}`)
    return { simulado: true }
  }
  return transporter.sendMail({ from: FROM, to: para, subject: asunto, html, text: texto })
}

module.exports = { enviar, plantillaConfirmacion }
