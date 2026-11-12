const express = require('express')
const { asyncHandler, requireUser, validate } = require('@nexo/shared')
const { Orden, OrdenDetalle } = require('../models')
const { ejecutarCheckout, SagaError } = require('../saga')

const router = express.Router()
router.use(requireUser) // S4: identidad tomada del JWT, nunca de cabeceras x-user-*

const METODOS = ['TARJETA_CREDITO', 'TARJETA_DEBITO', 'PSE', 'EFECTIVO']

function direccionValida(d) {
  if (typeof d === 'string') return validate.isNonEmptyString(d, 500)
  return d && typeof d === 'object' && validate.isNonEmptyString(d.direccion, 255) && validate.isNonEmptyString(d.ciudad, 100)
}

// ─── POST /api/orders/checkout ─────────────────────────────────────────────────
router.post(
  '/checkout',
  asyncHandler(async (req, res) => {
    const { items, direccion_envio, metodo_pago = 'TARJETA_CREDITO' } = req.body || {}

    const itemsValidos =
      Array.isArray(items) && items.length > 0 && items.length <= 50 &&
      items.every((i) => validate.isNonEmptyString(i?.id_producto, 100) && validate.isPositiveInt(i?.cantidad, 100))
    if (!itemsValidos) return res.status(400).json({ error: 'Ítems inválidos: cada ítem requiere id_producto y una cantidad entre 1 y 100.' })
    if (!direccionValida(direccion_envio)) return res.status(400).json({ error: 'Se requiere una dirección de envío válida (dirección y ciudad).' })
    if (!METODOS.includes(metodo_pago)) return res.status(400).json({ error: 'Método de pago no soportado.' })

    // Ítems repetidos se consolidan (evita reservar dos veces el mismo producto)
    const consolidados = Object.values(
      items.reduce((acc, { id_producto, cantidad }) => {
        acc[id_producto] = { id_producto, cantidad: (acc[id_producto]?.cantidad || 0) + cantidad }
        return acc
      }, {})
    )

    try {
      const orden = await ejecutarCheckout({ user: req.user, items: consolidados, direccion_envio, metodo_pago })
      res.status(201).json({ message: '¡Compra realizada exitosamente!', orden })
    } catch (err) {
      if (err instanceof SagaError) return res.status(err.status).json({ error: err.message, ...err.extra })
      throw err
    }
  })
)

const ORDEN_ATTRS = [
  'id_orden', 'id_cliente', 'correo_cliente', 'estado', 'subtotal', 'costo_envio', 'total',
  'direccion_envio', 'metodo_pago', 'fecha_estimada_entrega', ['creado_en', 'fecha_creacion'], 'actualizado_en',
]
const DETALLE_ATTRS = ['id_producto', 'nombre_producto', 'categoria', 'accent', 'precio_unitario', 'cantidad', 'subtotal']

// ─── GET /api/orders (historial del usuario) ──────────────────────────────────
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const ordenes = await Orden.findAll({
      where: { id_cliente: req.user.id_usuario },
      attributes: ORDEN_ATTRS,
      include: [{ model: OrdenDetalle, as: 'detalles', attributes: DETALLE_ATTRS }],
      order: [['creado_en', 'DESC']],
    })
    res.json({ ordenes })
  })
)

// ─── GET /api/orders/:id (solo si pertenece al usuario: evita IDOR) ──────────
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const orden = await Orden.findOne({
      where: { id_orden: req.params.id, id_cliente: req.user.id_usuario },
      attributes: ORDEN_ATTRS,
      include: [{ model: OrdenDetalle, as: 'detalles', attributes: DETALLE_ATTRS }],
    })
    if (!orden) return res.status(404).json({ error: 'Pedido no encontrado.' })
    const plain = orden.get({ plain: true })
    res.json({ orden: { ...plain, items: plain.detalles } })
  })
)

module.exports = router
