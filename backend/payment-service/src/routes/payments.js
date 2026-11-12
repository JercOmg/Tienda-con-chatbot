const express = require('express')
const { asyncHandler, requireInternal, requireUser, validate } = require('@nexo/shared')
const { Transaccion } = require('../models')
const { createGateway } = require('../gateways')

const router = express.Router()
const gateway = createGateway()
const METODOS = ['TARJETA_CREDITO', 'TARJETA_DEBITO', 'PSE', 'EFECTIVO']

// ─── POST /api/payments/process (INTERNA: solo order-service) ────────────────
router.post(
  '/process',
  requireInternal,
  asyncHandler(async (req, res) => {
    const { id_orden, id_cliente, monto, moneda = 'USD', metodo_pago = 'TARJETA_CREDITO' } = req.body || {}
    if (!validate.isNonEmptyString(id_orden, 50) || !validate.isNonEmptyString(id_cliente, 36) || !validate.isPrice(monto) || Number(monto) <= 0) {
      return res.status(400).json({ error: 'id_orden, id_cliente y monto válidos son requeridos.' })
    }
    if (!METODOS.includes(metodo_pago)) return res.status(400).json({ error: 'Método de pago no soportado.' })

    const resultado = await gateway.charge({ id_orden, monto: Number(monto), moneda, metodo_pago })
    const transaccion = await Transaccion.create({
      id_orden,
      id_cliente,
      monto,
      moneda,
      metodo_pago,
      estado: resultado.aprobado ? 'APROBADO' : 'RECHAZADO',
      referencia_pasarela: resultado.referencia,
      codigo_autorizacion: resultado.codigo_autorizacion,
      mensaje_respuesta: resultado.mensaje,
    })

    res.status(resultado.aprobado ? 200 : 402).json({
      aprobado: resultado.aprobado,
      pasarela: gateway.name,
      mensaje: resultado.mensaje,
      transaccion,
    })
  })
)

// ─── GET /api/payments/history (cliente autenticado) ──────────────────────────
router.get(
  '/history',
  requireUser,
  asyncHandler(async (req, res) => {
    const transacciones = await Transaccion.findAll({
      where: { id_cliente: req.user.id_usuario },
      order: [['creado_en', 'DESC']],
      limit: 100,
    })
    res.json({ transacciones })
  })
)

module.exports = router
