// ─── Patrón Adapter / Strategy para pasarelas de pago ─────────────────────────
// El servicio de pagos depende de la interfaz `PaymentGateway.charge()`, no de un
// proveedor concreto. Cambiar a Stripe, PayU o MercadoPago implica escribir un
// nuevo adaptador y seleccionarlo con PAYMENT_PROVIDER, sin tocar las rutas.

/**
 * @typedef {Object} ChargeRequest
 * @property {string} id_orden
 * @property {number} monto
 * @property {string} moneda
 * @property {string} metodo_pago
 * @typedef {Object} ChargeResult
 * @property {boolean} aprobado
 * @property {string} referencia
 * @property {string|null} codigo_autorizacion
 * @property {string} mensaje
 */

class PaymentGateway {
  /** @param {ChargeRequest} _req @returns {Promise<ChargeResult>} */
  // eslint-disable-next-line no-unused-vars
  async charge(_req) {
    throw new Error('No implementado')
  }
}

// Pasarela simulada (sandbox): latencia realista y tasa de aprobación configurable
class SimulatedGateway extends PaymentGateway {
  constructor({ approvalRate = 0.95, minLatency = 300, maxLatency = 600 } = {}) {
    super()
    this.name = 'SIMULADA'
    this.approvalRate = approvalRate
    this.minLatency = minLatency
    this.maxLatency = maxLatency
  }

  async charge({ id_orden }) {
    const latency = this.minLatency + Math.random() * (this.maxLatency - this.minLatency)
    await new Promise((r) => setTimeout(r, latency))
    const aprobado = Math.random() < this.approvalRate
    return {
      aprobado,
      referencia: `PAY-SIM-${id_orden}-${Date.now()}`,
      codigo_autorizacion: aprobado ? `AUTH-${Math.floor(100000 + Math.random() * 900000)}` : null,
      mensaje: aprobado
        ? 'Transacción aprobada por la pasarela de pago.'
        : 'Transacción rechazada: fondos insuficientes o tarjeta bloqueada.',
    }
  }
}

function createGateway() {
  const provider = (process.env.PAYMENT_PROVIDER || 'SIMULADA').toUpperCase()
  switch (provider) {
    case 'SIMULADA':
      return new SimulatedGateway({
        approvalRate: process.env.PAYMENT_APPROVAL_RATE !== undefined ? Number(process.env.PAYMENT_APPROVAL_RATE) : 0.95,
        minLatency: Number(process.env.PAYMENT_MIN_LATENCY_MS ?? 300),
        maxLatency: Number(process.env.PAYMENT_MAX_LATENCY_MS ?? 600),
      })
    // case 'STRIPE': return new StripeGateway(process.env.STRIPE_SECRET_KEY)
    default:
      throw new Error(`Proveedor de pagos no soportado: ${provider}`)
  }
}

module.exports = { PaymentGateway, SimulatedGateway, createGateway }
