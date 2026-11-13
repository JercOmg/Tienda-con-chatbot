const express = require('express')
const { asyncHandler, requireInternal, requireUser } = require('@nexo/shared')
const { Notificacion } = require('../models')
const { enviar, plantillaConfirmacion } = require('../mailer')

const router = express.Router()

// Lógica común: usada por el consumidor de RabbitMQ y por la ruta HTTP de respaldo
async function procesarOrdenPagada(ev) {
  if (!ev?.id_orden || !ev?.id_cliente || !ev?.destinatario) throw new Error('Evento orden.pagada incompleto')

  // Idempotencia: RabbitMQ garantiza "al menos una vez"; no duplicar correos
  const previa = await Notificacion.findOne({ where: { id_orden: ev.id_orden, evento_origen: 'orden.pagada', estado: 'ENVIADO' } })
  if (previa) return previa

  const { asunto, html, texto } = plantillaConfirmacion(ev)
  const notificacion = await Notificacion.create({
    id_orden: ev.id_orden,
    id_cliente: ev.id_cliente,
    canal: 'EMAIL',
    destinatario: ev.destinatario,
    asunto,
    cuerpo_mensaje: texto,
    estado: 'PENDIENTE',
    evento_origen: 'orden.pagada',
  })
  await enviarConReintentos(notificacion, { para: ev.destinatario, asunto, html, texto })
  return notificacion
}

// Fallos transitorios del SMTP (servidor reiniciando, DNS, red) no deben perder
// el correo: 3 reintentos con espera exponencial antes de marcarlo FALLIDO.
const ESPERAS_MS = (process.env.MAIL_RETRY_DELAYS_MS || '1000,3000,9000').split(',').map(Number)
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

async function enviarConReintentos(notificacion, correo) {
  for (let intento = 0; intento <= ESPERAS_MS.length; intento++) {
    try {
      await enviar(correo)
      await notificacion.update({ estado: 'ENVIADO' })
      console.log(`📧 [notification-service] Correo enviado a ${correo.para} (orden ${notificacion.id_orden}${intento ? `, intento ${intento + 1}` : ''})`)
      return true
    } catch (err) {
      if (intento === ESPERAS_MS.length) {
        await notificacion.update({ estado: 'FALLIDO' })
        console.error(`[notification-service] Falló el envío a ${correo.para} tras ${intento + 1} intentos: ${err.message}`)
        return false
      }
      await dormir(ESPERAS_MS[intento])
    }
  }
}

// Barrido periódico: reintenta las notificaciones FALLIDAS de las últimas 24 h
// (p. ej. si el SMTP estuvo caído más tiempo que los reintentos inmediatos).
async function reintentarFallidas() {
  const { Op } = require('sequelize')
  const fallidas = await Notificacion.findAll({
    where: { estado: 'FALLIDO', creado_en: { [Op.gte]: new Date(Date.now() - 24 * 3600 * 1000) } },
    limit: 50,
    order: [['creado_en', 'ASC']],
  })
  for (const n of fallidas) {
    const yaEnviada = await Notificacion.findOne({ where: { id_orden: n.id_orden, evento_origen: n.evento_origen, estado: 'ENVIADO' } })
    if (yaEnviada) {
      await n.update({ estado: 'ENVIADO' }) // duplicado de un envío que ya salió
      continue
    }
    try {
      await enviar({ para: n.destinatario, asunto: n.asunto, texto: n.cuerpo_mensaje, html: undefined })
      await n.update({ estado: 'ENVIADO' })
      console.log(`📧 [notification-service] Reenvío exitoso a ${n.destinatario} (orden ${n.id_orden})`)
    } catch {
      /* se reintentará en el próximo barrido */
    }
  }
  return fallidas.length
}

// ─── POST /api/notifications/send (INTERNA: respaldo si RabbitMQ no está) ────
router.post(
  '/send',
  requireInternal,
  asyncHandler(async (req, res) => {
    const notificacion = await procesarOrdenPagada(req.body)
    res.status(201).json({ message: 'Notificación procesada.', notificacion })
  })
)

// ─── GET /api/notifications/history (cliente autenticado) ─────────────────────
router.get(
  '/history',
  requireUser,
  asyncHandler(async (req, res) => {
    const notificaciones = await Notificacion.findAll({
      where: { id_cliente: req.user.id_usuario },
      order: [['creado_en', 'DESC']],
      limit: 50,
    })
    res.json({ notificaciones })
  })
)

module.exports = { router, procesarOrdenPagada, reintentarFallidas }
