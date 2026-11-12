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
  try {
    await enviar({ para: ev.destinatario, asunto, html, texto })
    await notificacion.update({ estado: 'ENVIADO' })
    console.log(`📧 [notification-service] Correo enviado a ${ev.destinatario} (orden ${ev.id_orden})`)
  } catch (err) {
    await notificacion.update({ estado: 'FALLIDO' })
    console.error(`[notification-service] Falló el envío a ${ev.destinatario}: ${err.message}`)
  }
  return notificacion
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

module.exports = { router, procesarOrdenPagada }
