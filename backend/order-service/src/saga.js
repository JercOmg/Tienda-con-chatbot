// ─── Saga orquestada del checkout ─────────────────────────────────────────────
// Pasos: precios del catálogo → reservar stock → crear orden PENDIENTE →
// cobrar → (OK) PAGADA + confirmar stock + evento | (FALLO) compensar.
const axios = require('axios')
const { config, internalHeaders, events } = require('@nexo/shared')
const { sequelize, Orden, OrdenDetalle } = require('./models')

const http = axios.create({ timeout: 8000, validateStatus: () => true })
const ENVIO_GRATIS_DESDE = 100
const COSTO_ENVIO = 9.99

const generateOrderId = () => `NX-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-4)}`
const round2 = (n) => Math.round(n * 100) / 100

class SagaError extends Error {
  constructor(status, message, extra = {}) {
    super(message)
    this.status = status
    this.extra = extra
  }
}

function formatDireccion(d) {
  if (typeof d === 'string') return d.trim().slice(0, 500)
  const partes = [d.direccion, d.ciudad, d.codigo_postal, d.pais].filter((x) => typeof x === 'string' && x.trim())
  return partes.join(', ').slice(0, 500)
}

// SEGURIDAD (S10): precio, nombre y categoría siempre salen del catálogo
async function cotizar(items) {
  const cotizados = []
  for (const { id_producto, cantidad } of items) {
    const r = await http.get(`${config.urls.catalog}/api/catalog/products/${encodeURIComponent(id_producto)}`)
    if (r.status !== 200 || !r.data.producto?.activo) {
      throw new SagaError(400, `El producto '${id_producto}' no existe o no está disponible.`)
    }
    const p = r.data.producto
    cotizados.push({ id_producto, cantidad, precio_unitario: Number(p.precio), nombre: p.nombre, categoria: p.categoria, accent: p.accent })
  }
  return cotizados
}

const stockItems = (items) => items.map(({ id_producto, cantidad }) => ({ id_producto, cantidad }))

async function compensarStock(items, id_orden) {
  const r = await http.post(`${config.urls.catalog}/api/catalog/release-stock`, { items: stockItems(items) }, { headers: internalHeaders() })
  if (r.status !== 200) console.error(`[saga ${id_orden}] ⚠️ Falló la compensación de stock (HTTP ${r.status})`)
  else console.log(`[saga ${id_orden}] 🔄 Stock liberado (compensación)`)
}

async function notificar(evento) {
  // Asíncrono vía RabbitMQ; si el broker no está disponible, degradación a HTTP
  if (await events.publish('orden.pagada', evento)) return 'rabbitmq'
  http
    .post(`${config.urls.notifications}/api/notifications/send`, evento, { headers: internalHeaders() })
    .catch((err) => console.warn('[saga] Notificación HTTP fallida (no crítico):', err.message))
  return 'http'
}

async function ejecutarCheckout({ user, items, direccion_envio, metodo_pago }) {
  const id_orden = generateOrderId()
  const cotizados = await cotizar(items)

  // Paso 1: reservar stock (síncrono, transacción con bloqueo en catalog-service)
  const reserva = await http.post(`${config.urls.catalog}/api/catalog/reserve-stock`, { items: stockItems(cotizados) }, { headers: internalHeaders() })
  if (reserva.status !== 200) {
    throw new SagaError(reserva.status === 409 || reserva.status === 404 ? reserva.status : 502, reserva.data?.error || 'No fue posible reservar el stock.')
  }
  console.log(`[saga ${id_orden}] ✅ Paso 1: stock reservado`)

  try {
    const subtotal = round2(cotizados.reduce((acc, i) => acc + i.precio_unitario * i.cantidad, 0))
    const costo_envio = subtotal > ENVIO_GRATIS_DESDE ? 0 : COSTO_ENVIO
    const total = round2(subtotal + costo_envio)

    // Paso 2: crear la orden y sus detalles en una transacción local (ORM)
    await sequelize.transaction(async (t) => {
      await Orden.create(
        {
          id_orden,
          id_cliente: user.id_usuario,
          correo_cliente: user.correo,
          estado: 'PENDIENTE',
          subtotal,
          costo_envio,
          total,
          direccion_envio: formatDireccion(direccion_envio),
          metodo_pago,
          fecha_estimada_entrega: 'Entrega estimada en 3-5 días hábiles',
        },
        { transaction: t }
      )
      await OrdenDetalle.bulkCreate(
        cotizados.map((i) => ({
          id_orden,
          id_producto: i.id_producto,
          nombre_producto: i.nombre,
          categoria: i.categoria,
          accent: i.accent,
          precio_unitario: i.precio_unitario,
          cantidad: i.cantidad,
          subtotal: round2(i.precio_unitario * i.cantidad),
        })),
        { transaction: t }
      )
    })
    console.log(`[saga ${id_orden}] ✅ Paso 2: orden PENDIENTE creada (total $${total})`)

    // Paso 3: cobrar (síncrono)
    const pago = await http.post(
      `${config.urls.payments}/api/payments/process`,
      { id_orden, id_cliente: user.id_usuario, monto: total, moneda: 'USD', metodo_pago },
      { headers: internalHeaders() }
    )

    if (pago.status !== 200 || !pago.data?.aprobado) {
      // Compensación: liberar stock y cancelar la orden
      await compensarStock(cotizados, id_orden)
      await Orden.update({ estado: 'CANCELADA', actualizado_en: new Date() }, { where: { id_orden } })
      const detalle = pago.data?.mensaje || pago.data?.error || 'Pasarela no disponible.'
      console.log(`[saga ${id_orden}] ❌ Paso 3: pago rechazado → orden CANCELADA`)
      throw new SagaError(402, 'El pago fue rechazado.', { detalle, id_orden, estado: 'CANCELADA' })
    }
    const { transaccion } = pago.data

    // Paso 4: confirmar orden y stock
    await Orden.update({ estado: 'PAGADA', actualizado_en: new Date() }, { where: { id_orden } })
    await http.post(`${config.urls.catalog}/api/catalog/confirm-stock`, { items: stockItems(cotizados) }, { headers: internalHeaders() })
    console.log(`[saga ${id_orden}] ✅ Paso 4: orden PAGADA`)

    // Paso 5: evento de dominio asíncrono (no bloquea la respuesta al usuario)
    const canal = await notificar({
      evento: 'orden.pagada',
      id_orden,
      id_cliente: user.id_usuario,
      destinatario: user.correo,
      total,
      moneda: 'USD',
      codigo_autorizacion: transaccion.codigo_autorizacion,
      productos: cotizados.map((i) => ({ nombre: i.nombre, cantidad: i.cantidad, precio_unitario: i.precio_unitario })),
      fecha: new Date().toISOString(),
    })
    console.log(`[saga ${id_orden}] 📨 Paso 5: evento orden.pagada publicado vía ${canal}`)

    return { id_orden, estado: 'PAGADA', subtotal, costo_envio, total, metodo_pago, codigo_autorizacion: transaccion.codigo_autorizacion }
  } catch (err) {
    if (err instanceof SagaError) throw err
    // Error inesperado después de reservar: compensar
    console.error(`[saga ${id_orden}] Error crítico: ${err.message}`)
    await compensarStock(cotizados, id_orden).catch(() => {})
    await Orden.update({ estado: 'CANCELADA', actualizado_en: new Date() }, { where: { id_orden } }).catch(() => {})
    throw new SagaError(500, 'Error interno durante el proceso de compra. Por favor, intenta nuevamente.')
  }
}

module.exports = { ejecutarCheckout, SagaError }
