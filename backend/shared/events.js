// Bus de eventos asíncrono sobre RabbitMQ (exchange tipo "topic").
// Productores publican eventos de dominio (ej. "orden.pagada") y los
// consumidores se suscriben con su propia cola durable.
const amqp = require('amqplib')
const config = require('./config')

const EXCHANGE = 'nexo.events'
let channelPromise = null
const suscripciones = [] // [queue, routingKey, handler] para reconectar

async function getChannel() {
  if (!config.rabbitUrl) return null
  if (!channelPromise) {
    channelPromise = (async () => {
      const conn = await amqp.connect(config.rabbitUrl)
      conn.on('close', () => {
        console.warn('[events] Conexión con RabbitMQ cerrada; se reabrirá en el próximo uso')
        channelPromise = null
        // Los consumidores mueren con la conexión: volver a suscribirlos
        if (suscripciones.length) setTimeout(resuscribir, 3000).unref()
      })
      conn.on('error', () => {})
      const ch = await conn.createChannel()
      await ch.assertExchange(EXCHANGE, 'topic', { durable: true })
      return ch
    })().catch((err) => {
      channelPromise = null
      throw err
    })
  }
  return channelPromise
}

// Devuelve true si el evento quedó en el broker; false si no hay broker.
async function publish(routingKey, payload) {
  try {
    const ch = await getChannel()
    if (!ch) return false
    const ok = ch.publish(EXCHANGE, routingKey, Buffer.from(JSON.stringify(payload)), {
      persistent: true,
      contentType: 'application/json',
      timestamp: Date.now(),
    })
    return ok
  } catch (err) {
    console.warn(`[events] No se pudo publicar ${routingKey}: ${err.message}`)
    return false
  }
}

// Suscripción con reintentos de conexión y ack manual (al menos una vez).
async function subscribe(queue, routingKey, handler, opts = {}) {
  if (!config.rabbitUrl) {
    console.warn(`[events] RABBITMQ_URL no definido: ${queue} no consumirá eventos`)
    return
  }
  if (!suscripciones.some((s) => s[0] === queue)) suscripciones.push([queue, routingKey, handler])
  return consumir(queue, routingKey, handler, opts)
}

function resuscribir() {
  for (const [q, rk, h] of suscripciones) consumir(q, rk, h).catch(() => {})
}

async function consumir(queue, routingKey, handler, { retries = 30, delayMs = 3000 } = {}) {
  for (let i = 1; i <= retries; i++) {
    try {
      const ch = await getChannel()
      await ch.assertQueue(queue, { durable: true })
      await ch.bindQueue(queue, EXCHANGE, routingKey)
      ch.prefetch(10)
      await ch.consume(queue, async (msg) => {
        if (!msg) return
        try {
          await handler(JSON.parse(msg.content.toString()))
          ch.ack(msg)
        } catch (err) {
          console.error(`[events] Error procesando ${routingKey}: ${err.message}`)
          ch.nack(msg, false, false) // descartar para no ciclar indefinidamente
        }
      })
      console.log(`📬 [events] Cola "${queue}" suscrita a "${routingKey}"`)
      return
    } catch (err) {
      console.warn(`⏳ [events] RabbitMQ no disponible (intento ${i}/${retries}): ${err.message}`)
      await new Promise((r) => setTimeout(r, delayMs))
    }
  }
}

module.exports = { publish, subscribe, EXCHANGE }
